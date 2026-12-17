import type { SealedContract } from '@/interfaces/contract'

/* Request body of POST /api/summarize */
export const summaryPayload = (c: SealedContract) => ({
  judul: c.title,
  jenis: c.type,
  nilai: c.value,
  tenggat: c.duration,
  pihak_pertama: c.first,
  pihak_kedua: c.second,
  isi_teks: c.clauses.map((clause) => `${clause.title}\n${clause.text}`).join('\n\n'),
})
