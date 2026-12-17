import { db } from '@/lib/db/db'
import { kopFor, kopStore, saveKop } from '@/lib/letter/kop'
import type { Kop } from '@/interfaces/drafting'

/* The village letterhead, live: changes as soon as the kades saves it */
export function useKop(villageId: string) {
  const d = db.use()
  const edits = kopStore.use()
  return { kop: kopFor(villageId, d.contracts, edits), save: (k: Kop) => saveKop(villageId, k) }
}
