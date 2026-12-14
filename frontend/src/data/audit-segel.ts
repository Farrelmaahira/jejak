import type { RoleKey } from '@/interfaces/auth'

/* Tabs of "Audit & Segel" and who may open each. GET /audit-logs: desa, BPD, Inspektorat and penyedia; seals: the overseers. */
export const auditSegelTabs: { key: 'jejak' | 'segel'; label: string; roles: RoleKey[] }[] = [
  { key: 'jejak', label: 'Jejak Audit', roles: ['perangkat_desa', 'pihak_kedua', 'bpd', 'inspektorat'] },
  { key: 'segel', label: 'Verifikasi Segel', roles: ['bpd', 'inspektorat'] },
]
