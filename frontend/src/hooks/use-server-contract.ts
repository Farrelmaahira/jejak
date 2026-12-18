import { useEffect, useRef, useState } from 'react'
import type { UserRole } from '@/interfaces/auth'
import { fetchContractsAPI } from '@/lib/api/contracts'
import { loadContract } from '@/lib/api/load-contract'
import { upsertContract } from '@/lib/db/upsert-contract'
import { db } from '@/lib/db/db'
import { withStatus } from '@/lib/db/with-status'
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

const POLL_MS = 30000
const MIN_GAP_MS = 10000

/* Loads a contract from the server into the local store, once per route code, and again when the tab gets focus
   (the other party may have acted in another browser). With `live` (waiting on the other party) it also checks every 30 s while the tab is visible.
   True while the first load is still going on. `id` skips the lookup when the server id is already known; it appearing after our own upsert must not load again. */
export function useServerContract(code: string, id: number | undefined, role: UserRole, enabled: boolean, live = false): boolean {
  const [finished, setFinished] = useState<string | null>(null)
  const [round, setRound] = useState(0)
  const last = useRef(0)
  const key = `${code}#${round}`

  useEffect(() => {
    if (!enabled) return
    const again = () => {
      if (document.visibilityState !== 'visible' || Date.now() - last.current < MIN_GAP_MS) return
      last.current = Date.now()
      setRound((n) => n + 1)
    }
    window.addEventListener('focus', again)
    const timer = live ? window.setInterval(again, POLL_MS) : undefined
    return () => {
      window.removeEventListener('focus', again)
      window.clearInterval(timer)
    }
  }, [enabled, live])

  useEffect(() => {
    if (!enabled || finished === key) return
    let active = true
    ;(id ? Promise.resolve(id) : serverId(code))
      .then((found) => (found === null ? null : loadContract(found, role, /^\d+$/.test(code) ? undefined : code)))
      .then((c) => {
        if (!active) return
        if (c) upsertContract(c)
        // the server hides a contract from the second party while the village revises it (draf): stop showing the old copy
        // shortcut: a failed fetch looks the same; the next focus or visit shows it again if it is still under review
        else if (id && role.role === 'pihak_kedua')
          db.set((d) => ({ ...d, contracts: d.contracts.map((x) => (x.apiId === id && x.status !== 'draf' ? withStatus(x, 'draf', 'Server') : x)) }))
        setFinished(key)
      })
    return () => {
      active = false
    }
  }, [code, key, id, role, enabled, finished])
  return enabled && !finished?.startsWith(`${code}#`)
}
