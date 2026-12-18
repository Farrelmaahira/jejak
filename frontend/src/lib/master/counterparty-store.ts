import type { Counterparty } from '@/interfaces/master'
import { createStore } from '@/lib/store/create-store'

/* Second parties the server lists (GET /counterparties, see useSyncCounterparties), kept in memory only. */
export const counterpartyStore = createStore<Counterparty[]>('jejak:counterparties-v2', () => [], false)
