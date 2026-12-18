import { useEffect, useState } from 'react'
import { useDash } from '@/hooks/use-dash'
import { useLaporan } from '@/hooks/use-laporan'
import { villages } from '@/data/master'
import type { TerminListItem } from '@/interfaces/api'
import { listTermin } from '@/lib/api/list-termin'
import { db } from '@/lib/db/db'
import { isClosed } from '@/lib/db/is-closed'
import { riskOf } from '@/lib/db/risk-of'
import { scopeContracts } from '@/lib/db/scope-contracts'

/* The regency auditor's home: contracts in the region (synced from GET /contracts), payments from GET /termin, citizen reports from GET /reports
   (plus local demo ones on contracts only this device has), escalations, and contracts ranked by risk. */
export function useInspHome() {
  const { session } = useDash()
  const d = db.use()
  const r = session.role
  const contracts = scopeContracts(d, r)
  const { all: reports } = useLaporan()
  // payments and the latest progress per contract, from the server (local copies of server contracts carry no payments)
  const [termin, setTermin] = useState<TerminListItem[]>([])
  useEffect(() => {
    let active = true
    listTermin().then((x) => active && x.ok && setTermin(x.data ?? []))
    return () => {
      active = false
    }
  }, [])
  // shortcut: the region's villages come from the master list, there is no GET /villages; ask the BE for one when villages are managed on the server
  const regionVillages = villages.filter((v) => v.regionId === r.regionId)
  const openEsc = reports.filter((x) => x.flow === 'diteruskan')
  const paidOf = (c: { apiId?: number }) => {
    const t = termin.find((x) => x.contractId === c.apiId)
    return t && { amount: t.totalDibayar, progress: t.progresTerakhir }
  }
  const risky = contracts.map((c) => ({ c, ...riskOf(c, reports, paidOf(c)) })).sort((a, b) => b.score - a.score)
  const villageOf = (code: string) => contracts.find((c) => c.code === code || String(c.apiId) === code)?.villageId

  // per village of the region: its contracts and its open (not closed) citizen reports
  const villageRows = regionVillages.map((v) => ({
    v,
    contracts: contracts.filter((c) => c.villageId === v.id),
    openReports: reports.filter((x) => villageOf(x.contractCode) === v.id && !isClosed(x)).length,
  }))

  return { session, role: r, contracts, villageRows, openEsc, risky }
}
