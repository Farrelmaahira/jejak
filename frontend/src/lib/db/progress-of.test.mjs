import assert from 'node:assert/strict'
import { test } from 'node:test'
import { progressOf } from './progress-of.ts'

test('a server contract shows the percent the server lists', () => {
  assert.equal(progressOf({ apiId: 7, progress: [{ percent: 20 }, { percent: 60 }], serverProgress: 40 }), 40)
  assert.equal(progressOf({ apiId: 7, progress: [{ percent: 20 }], serverProgress: 75 }), 75)
  assert.equal(progressOf({ apiId: 7, progress: [], serverProgress: 0 }), 0)
})

test('before the server percent is known, and for demo contracts, the latest report here', () => {
  assert.equal(progressOf({ progress: [] }), 0)
  assert.equal(progressOf({ apiId: 7, progress: [{ percent: 30 }] }), 30)
  assert.equal(progressOf({ progress: [{ percent: 20 }, { percent: 60 }], serverProgress: 40 }), 60)
})
