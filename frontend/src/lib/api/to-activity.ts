import type { ActivityItem } from '@/interfaces/activity'
import type { AuditLogItem } from '@/interfaces/api'
import { auditLabelOf } from '@/lib/dash/audit-label-of'
import { roleLabelOf } from '@/lib/dash/role-label-of'
import { contractHrefById } from '@/lib/dash/contract-href'

/* GET /audit-logs row -> feed line. The contract is named by its title (the internal id means nothing to a reader). */
export const toActivity = (l: AuditLogItem): ActivityItem => ({
  id: String(l.id),
  at: l.waktu,
  actor: l.aktorNama,
  role: roleLabelOf(l.aktorRole),
  action: auditLabelOf(l),
  contractLabel: l.contractId ? l.contractJudul || 'ini' : undefined,
  contractHref: l.contractId ? contractHrefById(l.contractId) : undefined,
})
