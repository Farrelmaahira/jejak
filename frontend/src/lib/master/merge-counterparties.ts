import type { CounterpartyResponse } from '@/lib/api/contracts'
import type { Counterparty } from '@/interfaces/master'
import { toCounterparty } from '@/lib/master/to-counterparty'
import { partyApiId } from '@/lib/drafting/party-api-id'

/* Backend rows come first; local-only parties (non-numeric ids) stay, cached backend rows the server no longer lists are dropped. */
export function mergeCounterparties(local: Counterparty[], api: CounterpartyResponse[]): Counterparty[] {
  const apiIds = new Set(api.map((c) => String(c.id)))
  return [...api.map(toCounterparty), ...local.filter((c) => !apiIds.has(c.id) && partyApiId(c.id) === null)]
}
