import { auditActions } from '@/data/audit-actions'
import type { AuditLogItem } from '@/interfaces/api'

/* Readable name of an audit-log action; an action the backend added later reads as a plain change, never as its raw code. */
export const auditLabelOf = (l: AuditLogItem) => auditActions[l.aksi]?.label ?? (l.aksi.startsWith('contract.') ? 'Memperbarui kontrak' : 'Memperbarui data')
