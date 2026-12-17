import type { Session } from '@/interfaces/auth'
import { sendContract } from '@/lib/api/send-contract'
import { update } from '@/lib/db/update'
import { withStatus } from '@/lib/db/with-status'

export const NOT_ON_SERVER = 'Kontrak ini baru tersimpan di perangkat ini, belum di server, jadi pihak kedua belum bisa melihatnya. Simpan ke server dulu.'

/* Sends a contract to the second party, on the server's word only: the local status follows a successful POST /send.
   A contract the server does not have is never marked as sent (the second party would never see it). Returns the error message, or '' when sent. */
export async function sendForReview(c: { code: string; apiId?: number }, s: Session, confirmCritical = false): Promise<string> {
  if (!c.apiId) return NOT_ON_SERVER
  const r = await sendContract(c.apiId, confirmCritical)
  // 409 CRITICAL_FINDINGS after the person already chose to send anyway can only be a missing mandatory clause (a rule, not the AI)
  if (!r.ok && r.code === 'CRITICAL_FINDINGS')
    return confirmCritical
      ? 'Ada pasal wajib yang belum ada di isi kontrak. Tambahkan pasal itu, simpan, lalu kirim lagi.'
      : 'Masih ada saran AI yang belum diikuti. Tekan Periksa ulang, lalu kirim lagi.'
  if (!r.ok) return r.error
  update(c.code, (x) => ({ ...withStatus(x, 'ditinjau', s.name), reviewDecision: undefined }))
  return ''
}
