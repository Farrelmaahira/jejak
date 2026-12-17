import assert from 'node:assert/strict'
import { test } from 'node:test'
import { NOT_READY, evidenceKind, uploadError } from './evidence-view.ts'

test('a server without POST /files reads as not available yet', () => {
  assert.equal(uploadError(404, 'x'), NOT_READY)
  assert.equal(uploadError(405, 'x'), NOT_READY)
  assert.equal(uploadError(400, 'File terlalu besar.'), 'File terlalu besar.')
  assert.equal(uploadError(429, 'Terlalu banyak unggahan.'), 'Terlalu banyak unggahan.')
})

test('each saved evidence shows the right way', () => {
  assert.equal(evidenceKind('image/png'), 'image')
  assert.equal(evidenceKind('application/pdf'), 'pdf')
  assert.equal(evidenceKind('text/uri-list', 'https://drive.google.com/x'), 'link')
  assert.equal(evidenceKind('text/uri-list', 'javascript:alert(1)'), 'other')
  assert.equal(evidenceKind('image/svg+xml'), 'other')
})
