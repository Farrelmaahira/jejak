import assert from 'node:assert/strict'
import { test } from 'node:test'
import { openStage, stageStates } from './stage-states.ts'

const order = ['draf', 'diaudit', 'ditinjau', 'ditandatangani', 'dipublikasikan', 'berjalan', 'selesai']
const states = (status, seen = {}, cancel) => stageStates(order, status, seen, cancel).map((x) => x.state).join(' ')

test('the current status sets done and current stages', () => {
  assert.equal(states('draf', { draf: '2026-12-01' }), 'now todo todo todo todo todo todo')
  assert.equal(states('ditinjau', { draf: 'a' }), 'done done now todo todo todo todo')
  assert.equal(states('berjalan', {}), 'done done done done done now todo')
  assert.equal(states('selesai', {}), 'done done done done done done done')
})

test('with the real history a cancelled contract stops at the status it was cancelled from, dated', () => {
  const s = stageStates(order, 'dibatalkan', { draf: '2026-12-01', diaudit: '2026-12-02', ditinjau: '2026-12-03' }, { from: 'ditinjau', at: '2026-12-05' })
  assert.equal(s.map((x) => x.state).join(' '), 'done done cancelled todo todo todo todo')
  assert.deepEqual(s[2], { state: 'cancelled', at: '2026-12-05' })
  assert.equal(s[1].at, '2026-12-02')
  // cancelled from draf even though an audit was seen
  assert.equal(states('dibatalkan', { draf: 'a', diaudit: 'b' }, { from: 'draf', at: 'c' }), 'cancelled todo todo todo todo todo todo')
})

test('without a history (local contract) the furthest stage seen is the stop', () => {
  assert.equal(states('dibatalkan', { draf: 'a', diaudit: 'b', ditinjau: 'c' }), 'done done cancelled todo todo todo todo')
  assert.equal(states('dibatalkan', {}), 'cancelled todo todo todo todo todo todo')
})

test('the open stage follows the section shown', () => {
  const s = stageStates(order, 'berjalan', {})
  assert.equal(openStage(order, s, 'draf'), 'diaudit')
  assert.equal(openStage(order, s, 'progres'), 'berjalan')
  assert.equal(openStage(order, s, null), null)
  assert.equal(openStage(order, stageStates(order, 'draf', {}), 'progres'), null)
})
