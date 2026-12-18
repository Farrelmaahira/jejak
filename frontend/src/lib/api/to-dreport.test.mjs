import assert from 'node:assert/strict'
import { test } from 'node:test'
import { toDReport } from './to-dreport.ts'

const base = { id: 1, contractId: 9, pelaporUserId: 5, kodePelacakan: 'LP-1', kategori: 'kualitas', deskripsi: '[Pasal 1] retak', status: 'baru', dibuatPada: '2026-12-01T00:00:00Z' }

test('the receipt logged as the reporter shows as Sistem, staff actions carry no guessed role', () => {
  const r = toDReport({ ...base, actions: [
    { id: 1, reportId: 1, aktorUserId: 5, tindakan: 'klarifikasi', catatan: 'Laporan pengaduan masyarakat telah diterima sistem periksa.', waktu: 'a' },
    { id: 2, reportId: 1, aktorUserId: 8, aktorNama: 'Budi', tindakan: 'klarifikasi', catatan: 'Mohon dijelaskan', waktu: 'b' },
  ] })
  assert.deepEqual(r.actions.map((a) => [a.by, a.kind, a.role]), [['Sistem', 'diterima', undefined], ['Budi', 'klarifikasi', undefined]])
})

test('aktorPeran from the server names the staff role and the system receipt', () => {
  const r = toDReport({ ...base, actions: [
    { id: 1, reportId: 1, aktorUserId: 0, aktorPeran: 'sistem', tindakan: 'klarifikasi', waktu: 'a' },
    { id: 2, reportId: 1, aktorUserId: 8, aktorNama: 'Budi', aktorPeran: 'bpd', tindakan: 'eskalasi', waktu: 'b' },
  ] })
  assert.deepEqual(r.actions.map((a) => [a.by, a.kind, a.role]), [['Sistem', 'diterima', undefined], ['Budi', 'eskalasi', 'bpd']])
})
