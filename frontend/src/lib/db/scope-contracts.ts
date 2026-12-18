import type { Db } from '@/interfaces/db'
import type { UserRole } from '@/interfaces/auth'
import { regionOfContract } from '@/lib/db/region-of-contract'

/* ---------- Scope per role ---------- */

export function scopeContracts(d: Db, r: UserRole) {
  // a draft that was cancelled was never sent to anyone but the village
  const sent = (c: Db['contracts'][number]) => c.status !== 'draf' && c.status !== 'diaudit' && c.status !== 'dibatalkan'
  return d.contracts.filter((c) => {
    if (r.role === 'perangkat_desa') return c.villageId === r.villageId
    if (r.role === 'warga') return c.villageId === r.villageId && (c.status === 'dipublikasikan' || c.status === 'berjalan' || c.status === 'selesai')
    if (r.role === 'bpd') return c.villageId === r.villageId && sent(c)
    // server contracts are already scoped to the auditor's regions by the server; the local master only places demo contracts
    if (r.role === 'inspektorat') return (c.apiId !== undefined || regionOfContract(c) === r.regionId) && sent(c)
    if (r.role === 'pihak_kedua') {
      return (c.apiId !== undefined || !r.counterpartyId || c.counterpartyId === r.counterpartyId || c.counterpartyId === 'cp-maju') && sent(c)
    }
    return c.counterpartyId === r.counterpartyId && sent(c)
  })
}
