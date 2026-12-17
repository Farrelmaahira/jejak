import type { SummaryPoints } from '@/interfaces/contract'

const isText = (v: unknown): v is string => typeof v === 'string'

/* The summary (GET /public/contracts/{id}/ringkasan) comes from outside, so check its shape before showing it */
export function isSummaryPoints(value: unknown): value is SummaryPoints {
  if (!value || typeof value !== 'object') return false
  const v = value as { lead?: unknown; items?: unknown }
  if (!isText(v.lead) || !v.lead.trim() || !Array.isArray(v.items) || !v.items.length) return false
  return v.items.every((it) => it && typeof it === 'object' && isText(it.title) && isText(it.desc))
}
