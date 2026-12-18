'use client'

import { useEffect, useSyncExternalStore } from 'react'
import { usePathname } from 'next/navigation'
import { serverReports } from '@/lib/reports/server-reports'

/* Server citizen reports of the signed-in account, loaded once per page and shared by every caller. */
export function useServerReports(userId: string, on = true) {
  const state = useSyncExternalStore(serverReports.subscribe, serverReports.get, serverReports.getServer)
  const path = usePathname()
  useEffect(() => {
    if (on) void serverReports.load(userId, path)
  }, [on, userId, path])
  return {
    result: on && state.owner === userId ? state.result : null,
    refresh: () => serverReports.load(userId, path, true),
  }
}
