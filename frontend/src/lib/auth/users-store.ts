import { USERS_KEY, seedUsers } from '@/data/auth'
import type { StoredUser } from '@/interfaces/auth'
import { createStore } from '@/lib/store/create-store'
import { DUMMY } from '@/lib/api/mock'

// the offline demo signs in with the seed accounts on this device; with the server this only holds the account of this visit
export const users = createStore<StoredUser[]>(USERS_KEY, () => (DUMMY ? seedUsers : []), DUMMY)

/* Browsers that saved the user list before a demo account existed get that account added */
export function ensureSeedUsers() {
  const missing = seedUsers.filter((s) => !users.get().some((u) => u.id === s.id || u.email.toLowerCase() === s.email.toLowerCase()))
  if (missing.length) users.set((all) => [...all, ...missing])
}
