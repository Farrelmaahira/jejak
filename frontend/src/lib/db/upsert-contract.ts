import type { DContract } from '@/interfaces/db'
import { db } from '@/lib/db/db'
import { withStatus } from '@/lib/db/with-status'

/* The server decides the versions (text and latest audit), who signed and whether it is sealed; the local copy only lends
   the drawn image and the stamp it already showed. Local versions would keep the wizard's own audit score and could differ
   from the text the server seals. */
const withServerRecord = (x: DContract, c: DContract): DContract => {
  const s = c.signatures
  return {
    ...x,
    versions: c.versions.length ? c.versions : x.versions,
    signatures: {
      // the drawing just made here shows until the server's copy (fileId) can be read; the e-meterai is the server's only
      ...(s.desa ? { desa: { ...s.desa, image: x.signatures.desa?.image } } : {}),
      ...(s.meterai ? { meterai: s.meterai } : {}),
      ...(s.pihak ? { pihak: { ...s.pihak, image: x.signatures.pihak?.image } } : {}),
    },
    seals: c.seals.length ? c.seals : x.seals,
    // the second party's comments, their replies and the decision live on the server
    reviews: c.reviews,
    reviewDecision: c.reviewDecision,
    reviewNote: c.reviewNote,
    // the server's status history (statusHistory) replaces the local one; its fallback row ('Server') does not
    history: c.history.some((h) => h.by !== 'Server') ? c.history : x.history,
  }
}

/* Puts a server contract into the local store. One the browser already has (same apiId) takes the server's status, versions, signatures and seal,
   keeping what lives only here (drawn images, terms, progress); a new one is added, with a different code if a local-only contract already uses it. */
export function upsertContract(c: DContract) {
  db.set((d) => {
    const own = d.contracts.some((x) => x.apiId === c.apiId)
    if (own) return { ...d, contracts: d.contracts.map((x) => (x.apiId === c.apiId ? withServerRecord(x.status !== c.status ? withStatus(x, c.status, 'Server') : x, c) : x)) }
    const taken = d.contracts.some((x) => x.code === c.code)
    return { ...d, contracts: [taken ? { ...c, code: `${c.code}-${c.apiId}` } : c, ...d.contracts] }
  })
}
