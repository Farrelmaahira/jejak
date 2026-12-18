import assert from 'node:assert/strict'
import { test } from 'node:test'
import { sha256 } from './sha256.ts'

// The server seals sha256([]byte(isi)) in Go; the browser must hash the same UTF-8 bytes (non-ASCII and the trailing newline included)
test('sha256 matches Go/sha256sum on non-ASCII text with a trailing newline', async () => {
  assert.equal(await sha256('Pasal 1 — Rp1.000.000\n'), '7541652b4cb89ca84f8854b2be6803af92d14a3c6b1671396d4cbaddc663fcbc')
})

test('sha256 does not trim or normalise the text', async () => {
  assert.notEqual(await sha256('Pasal 1\r\n'), await sha256('Pasal 1\n'))
  assert.notEqual(await sha256(' Pasal 1'), await sha256('Pasal 1'))
})
