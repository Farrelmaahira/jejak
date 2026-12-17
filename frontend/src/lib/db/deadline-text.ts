import type { DContract } from '@/interfaces/db'
import { daysUntil } from '@/lib/dates/days-until'
import { fmtDate } from '@/lib/dates/fmt-date'
import { deadlineOf } from '@/lib/db/deadline-of'
import { isActive } from '@/lib/db/is-active'
import { isLate } from '@/lib/db/is-late'

/* "12 Jan 2027 (5 hari lagi)" or "… (terlambat 3 hari)" */
export const deadlineText = (c: DContract) =>
  `${fmtDate(deadlineOf(c))}${isLate(c) ? ` (terlambat ${-daysUntil(deadlineOf(c))} hari)` : isActive(c) ? ` (${daysUntil(deadlineOf(c))} hari lagi)` : ''}`
