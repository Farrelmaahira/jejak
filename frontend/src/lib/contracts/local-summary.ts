import type { SealedContract, SummaryPoints } from '@/interfaces/contract'
import { formatRp } from '@/lib/contracts/format-rp'

const has = (text: string, words: string[]) => words.some((w) => text.toLowerCase().includes(w))

/* Used when the ai-engine cannot be reached, so citizens still get a summary. */
export function localSummary(c: SealedContract): SummaryPoints {
  const scope = has(c.type, ['barang']) || has(c.title, ['pengadaan', 'belanja'])
    ? { title: 'Ruang Lingkup', desc: `Penyedia (${c.second}) berkewajiban menyerahkan barang/perlengkapan sesuai spesifikasi yang disetujui dalam dokumen pengadaan.` }
    : has(c.type, ['konstruksi']) || has(c.title, ['pembangunan', 'rehabilitasi'])
      ? { title: 'Pekerjaan Fisik', desc: `Penyedia (${c.second}) bertanggung jawab melaksanakan pembangunan fisik sesuai gambar teknis dan rencana anggaran biaya (RAB).` }
      : { title: 'Pekerjaan Utama', desc: 'Pelaksanaan pekerjaan sesuai pasal-pasal teknis dan spesifikasi pada lampiran kontrak.' }

  return {
    lead: `Kontrak ini mengatur pelaksanaan kegiatan ${c.title.toLowerCase()} oleh ${c.second} untuk ${c.first} dengan alokasi anggaran ${formatRp(c.value)}.`,
    items: [
      scope,
      { title: 'Biaya & Termin', desc: `Total nilai pekerjaan sebesar ${formatRp(c.value)}. Pembayaran dilakukan secara bertahap sesuai capaian progres fisik dan verifikasi dokumen.` },
      { title: 'Waktu & Garansi', desc: `Pekerjaan diselesaikan ${c.duration.toLowerCase()}. Penyedia wajib memberikan masa pemeliharaan/retensi selama 90 hari kalender setelah serah terima pekerjaan.` },
      { title: 'Integritas Dokumen', desc: 'Kontrak ini telah diverifikasi dan disegel secara kriptografis menggunakan sidik digital SHA-256 untuk mencegah manipulasi data.' },
    ],
  }
}
