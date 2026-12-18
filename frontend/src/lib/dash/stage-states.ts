/* Which contract stages are done, which one is current, and where a cancelled contract stopped. Pure, so node:test loads it. */

export type StageState = 'done' | 'now' | 'cancelled' | 'todo'

/* The section (#hash) each stage opens on the contract page */
export const stageSection: Record<string, string> = {
  draf: 'draf',
  diaudit: 'draf',
  ditinjau: 'peninjauan',
  ditandatangani: 'tanda-tangan',
  dipublikasikan: 'publikasi',
  berjalan: 'progres',
  selesai: 'riwayat',
}

/* order: the stages in order; status: the contract's status now; seen: stages known to be reached, with their date when known
   (from the status history, the contract's own facts filling gaps). A cancelled contract stops at the status it was cancelled from
   (cancel.from), or without a history at the furthest stage seen: that one is "cancelled", the ones before it done, the rest never reached. */
export function stageStates(order: readonly string[], status: string, seen: Record<string, string>, cancel: { at?: string; from?: string } = {}) {
  const cancelled = status === 'dibatalkan'
  // a cancelled contract stops at the status it was cancelled from (history), else at the furthest stage seen
  const from = cancel.from ? order.indexOf(cancel.from) : -1
  const cur = !cancelled ? Math.max(0, order.indexOf(status)) : from >= 0 ? from : Math.max(0, ...order.map((s, i) => (s in seen ? i : -1)))
  return order.map((s, i): { state: StageState; at?: string } => {
    const at = seen[s] || undefined
    if (i < cur) return { state: 'done', at }
    if (i > cur) return { state: 'todo' }
    if (cancelled) return { state: 'cancelled', at: cancel.at }
    return { state: s === 'selesai' ? 'done' : 'now', at }
  })
}


/* The stage to mark as open for the part of the page shown: the latest reached stage that opens that section */
export function openStage(order: readonly string[], states: { state: StageState }[], section: string | null) {
  if (!section) return null
  const i = order.map((s, j) => (stageSection[s] === section && states[j].state !== 'todo' ? j : -1)).reduce((a, b) => Math.max(a, b), -1)
  return i < 0 ? null : order[i]
}
