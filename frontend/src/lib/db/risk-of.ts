import type { DContract, DReport } from '@/interfaces/db'
import { isLate } from '@/lib/db/is-late'
import { daysUntil } from '@/lib/dates/days-until'
import { deadlineOf } from '@/lib/db/deadline-of'
import { isClosed } from '@/lib/db/is-closed'
import { paidOf } from '@/lib/db/paid-of'
import { valueOf } from '@/lib/db/value-of'
import { progressOf } from '@/lib/db/progress-of'

/* Simple, explainable risk score used by the Inspektorat dashboard */
/* paid: what the server knows (GET /termin), since a contract loaded from the server carries no local payments */
export function riskOf(c: DContract, reports: DReport[], paid?: { amount: number; progress: number }) {
  const reasons: string[] = []
  let score = 0
  if (isLate(c)) {
    score += 3
    reasons.push(`Terlambat ${-daysUntil(deadlineOf(c))} hari`)
  }
  const open = reports.filter((r) => r.contractCode === c.code && !isClosed(r)).length
  if (open) {
    score += open
    reasons.push(`${open} laporan terbuka`)
  }
  const progress = Math.max(progressOf(c), paid?.progress ?? 0)
  const paidPct = Math.round((Math.max(paidOf(c), paid?.amount ?? 0) / Math.max(1, valueOf(c))) * 100)
  const gap = paidPct - progress
  if (gap > 10) {
    score += 2
    reasons.push(`Dibayar ${paidPct}%, progres ${progress}%`)
  }
  if (c.versions.length > 1) {
    score += 1
    reasons.push(`${c.versions.length} versi`)
  }
  return { score, reasons, paidPct, gap }
}
