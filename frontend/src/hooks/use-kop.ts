import { useEffect, useState } from 'react'
import { db } from '@/lib/db/db'
import { getVillageKop, putVillageKop } from '@/lib/api/village-kop'
import { kopFor } from '@/lib/letter/kop'
import { serverVillageId } from '@/lib/master/server-village-id'
import type { Kop } from '@/interfaces/drafting'

/* The village letterhead from the server (GET /villages/{id}/kop); saving goes to PUT and only shows once the server kept it. */
export function useKop(villageId: string) {
  const d = db.use()
  const id = serverVillageId(villageId)
  const [server, setServer] = useState<{ id: number; kop: Kop | null } | null>(null)

  useEffect(() => {
    if (!id) return
    let active = true
    getVillageKop(id).then((r) => active && r.ok && setServer({ id, kop: r.data.kop }))
    return () => {
      active = false
    }
  }, [id])

  const saved = server && server.id === id ? server.kop : null
  return {
    kop: kopFor(villageId, d.contracts, saved),
    save: async (k: Kop): Promise<{ ok: true } | { ok: false; error: string }> => {
      if (!id) return { ok: false, error: 'Desa akun ini belum terdaftar di server, jadi kop belum bisa disimpan.' }
      const r = await putVillageKop(id, k)
      if (!r.ok) return { ok: false, error: r.error }
      setServer({ id, kop: r.data.kop })
      return { ok: true }
    },
  }
}
