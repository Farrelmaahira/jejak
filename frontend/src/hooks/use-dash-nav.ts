import { useState } from 'react'
import { usePathname } from 'next/navigation'
import { NAV_KEY } from '@/data/dash-nav'

/* Desktop sidebar of the dashboard: collapsible, remembered. Phones and tablets use the bottom bar instead. */
export function useDashNav() {
  const path = usePathname()
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(NAV_KEY) === '1')

  const toggle = () =>
    setCollapsed((c) => {
      localStorage.setItem(NAV_KEY, c ? '0' : '1')
      return !c
    })

  return { path, collapsed, toggle }
}
