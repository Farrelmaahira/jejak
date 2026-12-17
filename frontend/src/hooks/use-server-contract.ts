import { useEffect, useState } from 'react'
import type { UserRole } from '@/interfaces/auth'
import { fetchContractsAPI } from '@/lib/api/contracts'
import { loadContract } from '@/lib/api/load-contract'
import { upsertContract } from '@/lib/db/upsert-contract'
import { idFromNumber } from '@/lib/dash/contract-href'

/* The id behind a route code: the server id itself (links from notifications), or the number of a listed contract. */
async function serverId(code: string): Promise<number | null> {
  if (/^\d+$/.test(code)) return Number(code)
  const hit = (await fetchContractsAPI()).find((c) => c.contractNumber === code)
  if (hit) return Number(hit.id)
  // a number from before the prefix change still carries the id
  const id = idFromNumber(code)
  return id ? Number(id) : null
}

/* Loads a contract from the server into the local store, once per route code. True while that is still going on.
   `id` skips the lookup when the server id is already known; it appearing after our own upsert must not load again. */
export function useServerContract(code: string, id: number | undefined, role: UserRole, enabled: boolean): boolean {
  const [finished, setFinished] = useState<string | null>(null)
  useEffect(() => {
    if (!enabled || finished === code) return
    let live = true
    ;(id ? Promise.resolve(id) : serverId(code))
      .then((found) => (found === null ? null : loadContract(found, role, /^\d+$/.test(code) ? undefined : code)))
      .then((c) => {
        if (!live) return
        if (c) upsertContract(c)
        setFinished(code)
      })
    return () => {
      live = false
    }
  }, [code, id, role, enabled, finished])
  return enabled && finished !== code
}
