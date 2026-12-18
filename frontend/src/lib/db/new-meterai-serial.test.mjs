import assert from 'node:assert/strict'
import { test } from 'node:test'
import { newMeteraiSerial } from './new-meterai-serial.ts'

test('a serial the server accepts, different every time', () => {
  const a = newMeteraiSerial()
  assert.match(a, /^[A-Z0-9][A-Z0-9-]{4,38}[A-Z0-9]$/)
  assert.notEqual(a, newMeteraiSerial())
})
