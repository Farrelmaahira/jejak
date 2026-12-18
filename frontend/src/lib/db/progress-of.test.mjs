import assert from 'node:assert/strict'
import { test } from 'node:test'
import { progressOf } from './progress-of.ts'

test('the further of the latest local report and the server percent', () => {
  assert.equal(progressOf({ progress: [] }), 0)
  assert.equal(progressOf({ progress: [], serverProgress: 40 }), 40)
  assert.equal(progressOf({ progress: [{ percent: 20 }, { percent: 60 }], serverProgress: 40 }), 60)
  assert.equal(progressOf({ progress: [{ percent: 20 }], serverProgress: 75 }), 75)
})
