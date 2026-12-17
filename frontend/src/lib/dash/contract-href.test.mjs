import assert from 'node:assert/strict'
import { test } from 'node:test'
import { contractHref, contractHrefById, decodeSegment } from './contract-href.ts'

test('server number first, local code as fallback, default tab left out', () => {
  assert.equal(contractHref({ number: 'SPK-1-0005', code: 'PRK-2026-053' }), '/dashboard/kontrak/SPK-1-0005')
  assert.equal(contractHref({ code: 'PRK-2026-053' }, 'ringkasan'), '/dashboard/kontrak/PRK-2026-053')
  assert.equal(contractHref({ code: 'PRK-2026-053' }, 'dokumen'), '/dashboard/kontrak/PRK-2026-053?tab=dokumen')
  assert.equal(contractHrefById(5, 'termin'), '/dashboard/kontrak/5?tab=termin')
})

test('codes with slashes stay one segment', () => {
  assert.equal(contractHref({ code: 'KTR/2026/11/002' }), '/dashboard/kontrak/KTR%2F2026%2F11%2F002')
  assert.equal(decodeSegment('KTR%2F2026%2F11%2F002'), 'KTR/2026/11/002')
  assert.equal(decodeSegment('50%'), '50%')
})
