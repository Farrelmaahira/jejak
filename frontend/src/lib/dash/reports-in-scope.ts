import type { UserRole } from '@/interfaces/auth'
import type { Db, DReport } from '@/interfaces/db'
import type { CreatedReportResponse } from '@/lib/api/reports'
import { toDReport } from '@/lib/api/to-dreport'
import { scopeContracts } from '@/lib/db/scope-contracts'
import { scopeReports } from '@/lib/db/scope-reports'

/* Server reports (GET /reports, scoped by the server) plus local demo reports on contracts that only exist on this device. */
export function reportsInScope(d: Db, role: UserRole, server: CreatedReportResponse[] = []): DReport[] {
  const contracts = scopeContracts(d, role)
  return [
    ...server.map((x) => toDReport(x, contracts.find((c) => c.apiId === x.contractId)?.code)),
    ...scopeReports(d, role).filter((x) => !contracts.find((c) => c.code === x.contractCode)?.apiId),
  ]
}
