import { useState } from 'react'
import { useDash } from '@/hooks/use-dash'
import type { LaporanFilter } from '@/interfaces/dash'
import type { DReport } from '@/interfaces/db'
import { useServerReports } from '@/hooks/use-server-reports'
import { reportsInScope } from '@/lib/dash/reports-in-scope'
import { reportInProgress } from '@/lib/dash/report-in-progress'
import { reportMatches } from '@/lib/dash/report-matches'
import { reportNeedsMe } from '@/lib/dash/report-needs-me'
import { db } from '@/lib/db/db'
import { isClosed } from '@/lib/db/is-closed'
import { scopeContracts } from '@/lib/db/scope-contracts'

/* Citizen reports an official can act on: server reports plus local demo ones, filtered and counted. */
export function useLaporan() {
  const { session } = useDash()
  const d = db.use()
  const role = session.role
  const [filter, setFilter] = useState<LaporanFilter>('perlu')
  const [query, setQuery] = useState('')
  const official = role.role === 'perangkat_desa' || role.role === 'bpd' || role.role === 'inspektorat'
  // the same GET /reports the sidebar badge and the bell use, loaded once per page
  const { result: server, refresh } = useServerReports(session.userId, official)

  const contracts = scopeContracts(d, role)
  const reports: DReport[] = reportsInScope(d, role, server?.ok ? server.data : undefined)
  const needsMe = (x: DReport) => reportNeedsMe(x, role.role)

  return {
    session,
    role: role.role,
    server,
    contracts,
    filter,
    setFilter,
    query,
    setQuery,
    // every report in scope, unfiltered (the inspektorat home counts and ranks with them)
    all: reports,
    list: reports.filter((x) => reportMatches(x, filter, query, needsMe)),
    counts: { perlu: reports.filter(needsMe).length, semua: reports.length, proses: reports.filter(reportInProgress).length, selesai: reports.filter(isClosed).length },
    refresh: () => void refresh(),
  }
}
