import type { DContract } from '@/interfaces/db'

/* How far the work is: the latest report known here or the percent the server lists (GET /contracts), whichever is further.
   The larger one, so a server that does not send it yet (or a report not synced yet) never pulls the figure back. */
export const progressOf = (c: Pick<DContract, 'progress' | 'serverProgress'>) =>
  Math.max(c.progress.length ? c.progress[c.progress.length - 1].percent : 0, c.serverProgress ?? 0)
