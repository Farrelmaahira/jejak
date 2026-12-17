import assert from 'node:assert/strict'
import { test } from 'node:test'
import { pruneServerContracts } from './prune-server-contracts.ts'

const k = (code, apiId, title = 'Judul') => ({ code, apiId, title })
const codes = (list) => list.map((c) => c.code)

test('drops contracts the server no longer lists, keeps local samples', () => {
  assert.deepEqual(codes(pruneServerContracts([k('A', 1), k('B', 9), k('LOCAL')], [{ id: 1, title: 'Judul' }])), ['A', 'LOCAL'])
})

test('the copy whose code is the server number wins', () => {
  const out = pruneServerContracts([k('PRK-047', 2), k('KTR/002', 2)], [{ id: 2, contractNumber: 'KTR/002', title: 'Judul' }])
  assert.deepEqual(codes(out), ['KTR/002'])
})

test('no number match: the copy with the server title wins, never the newest', () => {
  const local = [k('PRK-046', 1, 'Pengadaan testing 39 AC'), k('PRK-050', 1, 'Pengadaan 30 Motor Kopdes')]
  const out = pruneServerContracts(local, [{ id: 1, contractNumber: 'SPK-1-0001', title: 'Pengadaan testing 39 AC' }])
  assert.deepEqual(codes(out), ['PRK-046'])
})

test('no copy matches: all are dropped so the sync reloads the real one', () => {
  const out = pruneServerContracts([k('PRK-049', 1, 'Palsu'), k('PRK-050', 1, 'Palsu juga'), k('LOCAL')], [{ id: 1, contractNumber: 'SPK-1-0001', title: 'Asli' }])
  assert.deepEqual(codes(out), ['LOCAL'])
})

test('an empty server list removes every server copy but no local sample', () => {
  assert.deepEqual(codes(pruneServerContracts([k('A', 1), k('LOCAL')], [])), ['LOCAL'])
})
