import type { DContract } from '@/interfaces/db'
import type { RoleKey } from '@/interfaces/auth'
import { openCritical } from '@/lib/db/open-critical'
import { daysUntil } from '@/lib/dates/days-until'
import { fmtDate } from '@/lib/dates/fmt-date'

/* What should happen next, in plain words: `text` tells the one who acts (who) what to do, `wait` tells everyone else what they are waiting for.
   Used by the banner of a contract, the contract list and the "perlu tindakan" lists. */
export function nextStep(c: DContract): { tab: string; text: string; wait: string; who: RoleKey } | null {
  const desa = (tab: string, text: string, wait: string) => ({ tab, text, wait, who: 'perangkat_desa' as const })
  const pihak = (tab: string, text: string, wait: string) => ({ tab, text, wait, who: 'pihak_kedua' as const })
  if (c.status === 'draf' || c.status === 'diaudit')
    // a server contract is checked in the AI panel next to the clauses ('draf'); the local check ('audit') is only for local drafts
    return openCritical(c) && !c.apiId ? desa('audit', 'Perbaiki masalah penting yang ditemukan AI', 'Desa sedang menyiapkan isi kontrak') : desa('draf', 'Kirim kontrak ke pihak kedua untuk ditinjau', 'Desa sedang menyiapkan isi kontrak')
  if (c.status === 'ditinjau') {
    if (c.reviewDecision === 'revisi') return desa('draf', 'Pihak kedua meminta perubahan. Ubah pasal lalu kirim ulang', 'Menunggu desa mengubah isi kontrak')
    if (c.reviewDecision !== 'setuju') return pihak('peninjauan', 'Tinjau isi kontrak, lalu setujui atau minta perubahan', 'Menunggu pihak kedua meninjau kontrak')
    if (!c.signatures.desa || !c.signatures.meterai) return desa('tanda-tangan', 'Tanda tangani kontrak dan bubuhkan e-meterai', 'Menunggu tanda tangan desa')
    return pihak('tanda-tangan', 'Tanda tangani kontrak', 'Menunggu tanda tangan pihak kedua')
  }
  if (c.status === 'ditandatangani')
    return !c.seals.length ? desa('segel', 'Segel dokumen supaya isinya terkunci', 'Menunggu desa menyegel dokumen') : desa('publikasi', 'Tampilkan kontrak di portal warga', 'Menunggu desa menampilkan kontrak di portal warga')
  if (c.status === 'dipublikasikan') return desa('spk', 'Terbitkan SPK supaya pekerjaan bisa dimulai', 'Menunggu desa menerbitkan SPK')
  if (c.status === 'berjalan') {
    const due = c.terms.find((t) => !t.paidDate && daysUntil(t.planDate) <= 7)
    if (due) return desa('termin', `${due.label} jatuh tempo ${fmtDate(due.planDate)}`, `${due.label} jatuh tempo ${fmtDate(due.planDate)}`)
    // the second party does the work, so it reports progress (the village may add updates too)
    return pihak('progres', 'Laporkan progres pekerjaan', 'Pekerjaan sedang berjalan')
  }
  return null
}
