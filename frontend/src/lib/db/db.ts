import { createStore } from '@/lib/store/create-store'
import type { Db } from '@/interfaces/db'
import { DUMMY } from '@/lib/api/mock'

/* Contracts and reports for the dashboard: filled from the server on every visit and kept in memory only, so a reload always
   shows what the server has. The offline demo (NEXT_PUBLIC_DUMMY=1) keeps its simulated actions in localStorage. */
export const db = createStore<Db>('jejak:db-v2', () => ({ contracts: [], reports: [] }), DUMMY)
