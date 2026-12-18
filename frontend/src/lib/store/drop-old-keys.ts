import { DUMMY } from '@/lib/api/mock'

// copies of server data older builds kept in this browser; the server is the only source now
const OLD_KEYS = ['jejak:db-v2', 'jejak:users-v2', 'jejak:auth-tokens', 'jejak:counterparties-v2', 'jejak:kop-v1', 'jejak:reports']

/* Removes them once per visit, so localStorage holds only the session, the token and UI preferences. The offline demo keeps its data. */
export function dropOldKeys() {
  if (DUMMY) return
  try {
    for (const k of OLD_KEYS) localStorage.removeItem(k)
  } catch {
    /* storage blocked: nothing kept there either */
  }
}
