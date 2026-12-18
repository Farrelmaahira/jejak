'use client'

import type { Session } from '@/interfaces/auth'
import type { Db } from '@/interfaces/db'
import type { NavCounts } from '@/interfaces/dash'
import { useServerReports } from '@/hooks/use-server-reports'
import { toDReport } from '@/lib/api/to-dreport'
import { navCounts } from '@/lib/dash/nav-counts'
import { isClosed } from '@/lib/db/is-closed'
import { desaAnswered } from '@/lib/db/desa-answered'

/* Sidebar badges: the report badge counts server reports (GET /reports, scoped by role, shared per page); contracts stay local. */
export function useNavCounts(data: Db, session: Session): NavCounts {
  const role = session.role.role
  const server = useServerReports(session.userId, role !== 'pihak_kedua' && role !== 'admin_daerah').result

  const local = navCounts(data, session)
  if (!server?.ok) return local
  const list = server.data.map((x) => toDReport(x))
  const waiting = list.filter((x) =>
    role === 'warga' ? !isClosed(x) : role === 'perangkat_desa' ? !isClosed(x) && !desaAnswered(x) : role === 'bpd' ? x.flow === 'baru' : x.flow === 'diteruskan',
  )
  return { ...local, reports: waiting.length }
}
