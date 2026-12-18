import type { UserRole } from '@/interfaces/auth'
import { loadContract } from '@/lib/api/load-contract'
import { upsertContract } from '@/lib/db/upsert-contract'

/* Reads a server contract again after an action, so the screen shows what the server kept. False when it could not be read. */
export async function refreshContract(apiId: number, role: UserRole): Promise<boolean> {
  const fresh = await loadContract(apiId, role)
  if (fresh) upsertContract(fresh)
  return Boolean(fresh)
}
