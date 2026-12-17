import assert from 'node:assert/strict'
import { test } from 'node:test'
import { contractHref, contractHrefById, decodeSegment, idFromNumber, tabHref } from './contract-href.ts'

const c = { number: 'PRK-1-0010', code: 'PRK-2026-053' }

test('server number first, local code as fallback', () => {
  assert.equal(contractHref(c), '/dashboard/kontrak/PRK-1-0010')
  assert.equal(contractHref({ code: 'PRK-2026-053' }), '/dashboard/kontrak/PRK-2026-053')
})

test('only tab keys in ?tab=, sections in the hash, Ringkasan without a query', () => {
  assert.equal(contractHref(c, 'isi'), '/dashboard/kontrak/PRK-1-0010?tab=isi')
  assert.equal(contractHref(c, 'draf'), '/dashboard/kontrak/PRK-1-0010?tab=isi#draf')
  assert.equal(contractHref(c, 'termin'), '/dashboard/kontrak/PRK-1-0010?tab=pekerjaan#termin')
  assert.equal(contractHref(c, 'segel'), '/dashboard/kontrak/PRK-1-0010#segel')
  assert.equal(contractHref(c, 'ringkasan'), '/dashboard/kontrak/PRK-1-0010')
  assert.equal(contractHref(c, 'laporan'), '/dashboard/kontrak/PRK-1-0010?tab=laporan')
  assert.equal(contractHrefById(5, 'spk'), '/dashboard/kontrak/5?tab=isi#spk')
})

test('old keys become canonical, unknown ones are dropped', () => {
  assert.equal(tabHref('/k', 'dokumen'), '/k?tab=isi')
  assert.equal(tabHref('/k', 'progres'), '/k?tab=pekerjaan#progres')
  assert.equal(tabHref('/k', 'tanda-tangan'), '/k?tab=isi#tanda-tangan')
  assert.equal(tabHref('/k', 'apa-saja'), '/k')
})

test('codes with slashes stay one segment', () => {
  assert.equal(contractHref({ code: 'KTR/2026/11/002' }), '/dashboard/kontrak/KTR%2F2026%2F11%2F002')
  assert.equal(decodeSegment('KTR%2F2026%2F11%2F002'), 'KTR/2026/11/002')
  assert.equal(decodeSegment('50%'), '50%')
})

test('links with the old prefix still find the contract by its id', () => {
  assert.equal(idFromNumber('SPK-1-0005'), '5')
  assert.equal(idFromNumber('PRK-12-0140'), '140')
  assert.equal(idFromNumber('PRK-2026-053'), null)
  assert.equal(idFromNumber('5'), null)
})
