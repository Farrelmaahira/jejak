import assert from 'node:assert/strict'
import { test } from 'node:test'
import { contractHref, contractHrefById, decodeSegment, fromSegments, idFromNumber, partHref, serverNumber } from './contract-href.ts'

const c = { number: 'PRK-1-0010', code: 'PRK-2026-053' }

test('server number first, local code as fallback', () => {
  assert.equal(contractHref(c), '/dashboard/kontrak/PRK-1-0010')
  assert.equal(contractHref({ code: 'PRK-2026-053' }), '/dashboard/kontrak/PRK-2026-053')
})

test('each part is a clean path segment, the overview the bare path', () => {
  assert.equal(contractHref(c, 'isi'), '/dashboard/kontrak/PRK-1-0010/draf')
  assert.equal(contractHref(c, 'draf'), '/dashboard/kontrak/PRK-1-0010/draf')
  assert.equal(contractHref(c, 'peninjauan'), '/dashboard/kontrak/PRK-1-0010/tinjauan')
  assert.equal(contractHref(c, 'tinjauan'), '/dashboard/kontrak/PRK-1-0010/tinjauan')
  assert.equal(contractHref(c, 'pekerjaan'), '/dashboard/kontrak/PRK-1-0010/progres')
  assert.equal(contractHref(c, 'termin'), '/dashboard/kontrak/PRK-1-0010/termin')
  assert.equal(contractHref(c, 'segel'), '/dashboard/kontrak/PRK-1-0010/segel')
  assert.equal(contractHref(c, 'laporan'), '/dashboard/kontrak/PRK-1-0010/laporan')
  assert.equal(contractHref(c, 'ringkasan'), '/dashboard/kontrak/PRK-1-0010')
  assert.equal(contractHrefById(5, 'spk'), '/dashboard/kontrak/5/spk')
  assert.ok(!contractHref(c, 'spk').includes('?') && !contractHref(c, 'spk').includes('#'))
})

test('old names become canonical, unknown ones give the bare path', () => {
  assert.equal(partHref('/k', 'dokumen'), '/k/draf')
  assert.equal(partHref('/k', 'riwayat'), '/k/riwayat')
  assert.equal(partHref('/k', 'apa-saja'), '/k')
})

test('address segments name the part; unknown or nested ones are null', () => {
  assert.deepEqual(fromSegments(undefined), { tab: 'ringkasan' })
  assert.deepEqual(fromSegments(['tinjauan']), { tab: 'isi', section: 'peninjauan' })
  assert.deepEqual(fromSegments(['termin']), { tab: 'pekerjaan', section: 'termin' })
  assert.equal(fromSegments(['peninjauan']), null)
  assert.equal(fromSegments(['apa']), null)
  assert.equal(fromSegments(['draf', 'lagi']), null)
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

test('a new contract takes the server number at once', () => {
  assert.equal(serverNumber({ id: 46, villageId: 1 }), 'PRK-1-0046')
  assert.equal(serverNumber({ id: 12345, villageId: 3 }), 'PRK-3-12345')
  assert.equal(serverNumber({ id: 46, villageId: 1, contractNumber: 'PRK-1-0046' }), 'PRK-1-0046')
  assert.equal(serverNumber({ id: 46 }), undefined)
  assert.equal(idFromNumber(serverNumber({ id: 46, villageId: 1 })), '46')
})
