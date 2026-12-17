import type { RoleKey } from '@/interfaces/auth'
import type { NavCounts, NavItem } from '@/interfaces/dash'

/* Sidebar entries per role, at most 5: Beranda, Kontrak, Laporan, Termin or Audit & Segel, and for the village Kop Surat
   (the letterhead page). Creating, notifications and the profile live in the pages and the top bar. */
export function navFor(role: RoleKey, counts: NavCounts): NavItem[] {
  const home = { to: '/dashboard', label: 'Beranda', icon: 'home', end: true }
  const auditSeal = { to: '/dashboard/audit-segel', label: 'Audit & Segel', icon: 'shield' }
  const reports = (label: string) => ({ to: '/dashboard/laporan', label, icon: 'flag', badge: counts.reports })

  if (role === 'warga') return [home, { to: '/dashboard/kontrak', label: 'Kontrak Desa', icon: 'file' }, reports('Laporan Saya')]
  if (role === 'perangkat_desa') return [home, { to: '/dashboard/kontrak', label: 'Kontrak', icon: 'file', badge: counts.contracts }, reports('Laporan Warga'), auditSeal, { to: '/dashboard/kop-surat', label: 'Kop Surat', icon: 'doc' }]
  if (role === 'pihak_kedua')
    return [home, { to: '/dashboard/kontrak', label: 'Kontrak Saya', icon: 'file', badge: counts.contracts }, { to: '/dashboard/termin', label: 'Termin', icon: 'wallet' }]
  if (role === 'admin_daerah') return [home, { to: '/dashboard/admin-daerah', label: 'Admin Daerah', icon: 'shield' }]
  const watched = { to: '/dashboard/kontrak', label: 'Kontrak Diawasi', icon: 'eye' }
  if (role === 'bpd') return [home, watched, reports('Laporan Warga'), auditSeal]
  return [home, watched, reports('Laporan Eskalasi'), { to: '/dashboard/termin', label: 'Termin vs Realisasi', icon: 'chart' }, auditSeal]
}
