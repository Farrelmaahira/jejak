import type { DReport, Db } from '@/interfaces/db'

/* ---------- Reports ---------- */

/* Seed reports that belong to the demo citizen account (older saved data has no owner on them) */
const seedOwners: Record<string, Pick<DReport, 'owner'>> = {
  'LPR-2026-0102': { owner: 'warga@jejak.id' },
  'LPR-2026-0087': { owner: 'warga@jejak.id' },
}

/* The reports in the local store (demo data); citizens' reports themselves come from the server (GET /reports) */
export function allReports(d: Db): DReport[] {
  return d.reports.map((r) => (r.owner || !seedOwners[r.id] ? r : { ...r, ...seedOwners[r.id] }))
}
