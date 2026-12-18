import type { UserRole } from '@/interfaces/auth'
import type { DContract } from '@/interfaces/db'
import { apiRequest } from '@/lib/api/api-request'
import type { ContractListItem } from '@/lib/api/contracts'
import { loadContract } from '@/lib/api/load-contract'
import { pruneServerContracts } from '@/lib/contracts/prune-server-contracts'
import { toContractStatus } from '@/lib/contracts/to-contract-status'
import { uniqueBy } from '@/lib/contracts/unique-by'
import { db } from '@/lib/db/db'
import { upsertContract } from '@/lib/db/upsert-contract'
import { withStatus } from '@/lib/db/with-status'
import { createStore } from '@/lib/store/create-store'

/* Whether the first sync of this visit finished (the store is in memory, so pages wait for it instead of showing an empty list) */
export const firstSync = createStore<{ done: boolean; error: string }>('jejak:first-sync', () => ({ done: false, error: '' }), false)

/* Brings the contracts the server lists for this user into the local store: stale or duplicate server copies go (pruneServerContracts),
   unknown ones are loaded in full, known ones take the server's status, number and progress. A failed or offline fetch changes nothing. */
export async function syncServerContracts(role: UserRole): Promise<void> {
  let error = 'Daftar kontrak belum bisa dimuat dari server.'
  try {
    error = await sync(role)
  } finally {
    firstSync.set(() => ({ done: true, error }))
  }
}

/* '' when done, else why the list could not be read */
async function sync(role: UserRole): Promise<string> {
  const r = await apiRequest<ContractListItem[]>('/contracts')
  if (!r.ok) return `Daftar kontrak belum bisa dimuat dari server. ${r.error}`
  if (!Array.isArray(r.data)) return 'Daftar kontrak dari server tidak terbaca.'
  const list = uniqueBy(r.data, (c) => c.id)
  db.set((d) => ({ ...d, contracts: pruneServerContracts(d.contracts, list.map((c) => ({ id: Number(c.id), contractNumber: c.contractNumber, title: c.title }))) }))
  const known = new Map(db.get().contracts.filter((c) => c.apiId).map((c) => [c.apiId, c]))
  const loaded = await Promise.all(list.filter((c) => !known.has(Number(c.id))).map((c) => loadContract(Number(c.id), role, c.contractNumber)))
  loaded.forEach((c) => c && upsertContract(c))
  const byId = new Map(list.map((c) => [Number(c.id), c]))
  const withServer = (c: DContract) => {
    const s = c.apiId ? byId.get(c.apiId) : undefined
    if (!s) return c
    const status = toContractStatus(s.status)
    const next = status !== c.status ? withStatus(c, status, 'Server') : c
    const numbered = s.contractNumber && next.number !== s.contractNumber ? { ...next, number: s.contractNumber } : next
    return typeof s.progress === 'number' && numbered.serverProgress !== s.progress ? { ...numbered, serverProgress: s.progress } : numbered
  }
  db.set((d) => ({ ...d, contracts: d.contracts.map(withServer) }))
  return ''
}
