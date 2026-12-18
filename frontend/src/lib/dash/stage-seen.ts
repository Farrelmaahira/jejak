import type { DContract } from '@/interfaces/db'

/* The stages a contract has reached, with a date when one is known: from the status history, and where it has none, the contract's
   own facts: an audit, a review, both signatures, a seal or publication, an SPK or progress. */
export function stageSeen(c: DContract): Record<string, string> {
  const seen: Record<string, string> = { draf: c.createdAt }
  // the real history first: each stage dated by the latest change into it (a revision goes back to draf);
  // the fallback row of an older server ('Server') only carries the creation date
  for (const h of c.history) if (h.status !== 'dibatalkan' && h.by !== 'Server') seen[h.status] = h.at
  // the facts below only fill stages the history does not have (local contracts, older servers)
  const audited = c.versions.find((v) => v.audit?.score)
  if (audited) seen.diaudit ||= audited.audit.at
  if (c.reviews.length || c.reviewDecision) seen.ditinjau ||= c.reviews[0]?.at ?? ''
  if (c.signatures.desa && c.signatures.pihak) seen.ditandatangani ||= c.signatures.pihak.at
  if (c.publication || c.seals.length) seen.dipublikasikan ||= c.publication?.at ?? ''
  if (c.spk || c.progress.length) seen.berjalan ||= c.spk?.date ?? c.progress[0]?.at ?? ''
  return seen
}

/* When and from which stage a contract was cancelled: from the status history (statusDari of the change to dibatalkan) */
export function cancelInfo(c: DContract): { at?: string; from?: string } {
  const h = [...c.history].reverse().find((x) => x.status === 'dibatalkan' && x.by !== 'Server')
  return { at: h?.at, from: h?.from }
}
