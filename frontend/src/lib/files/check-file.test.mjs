import assert from 'node:assert/strict'
import { test } from 'node:test'
import { checkFile } from './check-file.ts'

test('only the allowed types and sizes pass', () => {
  assert.equal(checkFile({ name: 'a.jpg', type: 'image/jpeg', size: 1000 }, 'progres'), '')
  assert.equal(checkFile({ name: 'a.pdf', type: 'application/pdf', size: 1000 }, 'progres'), '')
  assert.match(checkFile({ name: 'a.pdf', type: 'application/pdf', size: 1000 }, 'logo'), /tidak bisa dipakai/)
  assert.match(checkFile({ name: 'x.svg', type: 'image/svg+xml', size: 10 }, 'logo'), /tidak bisa dipakai/)
  assert.match(checkFile({ name: 'x.html', type: 'text/html', size: 10 }, 'progres'), /tidak bisa dipakai/)
  assert.match(checkFile({ name: 'big.png', type: 'image/png', size: 2 * 1024 * 1024 }, 'logo'), /terlalu besar/)
})
