import type { DContract } from '@/interfaces/db'

/* How far the work is. A server contract takes the percent the server lists (GET /contracts, latest work_progress) once it is known,
   so every role sees the same figure; until then, and for local demo contracts, the latest report known here. */
export const progressOf = (c: Pick<DContract, 'progress' | 'serverProgress'> & { apiId?: number }) =>
  c.apiId !== undefined && c.serverProgress !== undefined ? c.serverProgress : c.progress.length ? c.progress[c.progress.length - 1].percent : 0
