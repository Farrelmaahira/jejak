import { getMe } from '@/lib/api/get-me'
import { counterpartyStore } from '@/lib/master/counterparty-store'
import { mergeCounterparties } from '@/lib/master/merge-counterparties'

/* The business of a second party's own account, from GET /auth/me (GET /counterparties is for the village only and answers 403 here).
   The business is put in the local store so its name shows on the contracts; undefined when the account has none. */
export async function ownCounterpartyId(): Promise<string | undefined> {
  const r = await getMe()
  const u = r.ok ? r.data.usaha : null
  if (!r.ok || !u) return undefined
  counterpartyStore.set((list) => mergeCounterparties(list, [{ id: u.id, userId: r.data.userId, nama: u.nama, namaKontak: r.data.nama, jenis: u.jenis, email: r.data.email, npwp: u.npwp, alamat: u.alamat }]))
  return String(u.id)
}
