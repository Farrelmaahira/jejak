import { useEffect } from 'react'
import { allTabs, tabAliases } from '@/data/dash-tabs'
import { sectionsFor } from '@/data/dash'
import { useQueryTab } from '@/hooks/use-query-tab'
import type { Session } from '@/interfaces/auth'
import type { DContract } from '@/interfaces/db'
import { tabItems } from '@/lib/dash/tab-items'
import { allReports } from '@/lib/db/all-reports'
import { db } from '@/lib/db/db'
import { isClosed } from '@/lib/db/is-closed'

/* The tabs a role sees on a contract, the one picked in the address (?tab=), and a way to switch. */
export function useContractTabs(c: DContract, session: Session) {
  const d = db.use()
  const allow = sectionsFor[session.role.role]
  const can = (s: string) => !allow || allow.includes(s)
  const tabs = allTabs.filter((t) => t.sections.some(can))
  const { tab, section, go } = useQueryTab(tabs.map((t) => t.key), tabAliases)
  const openReports = allReports(d).filter((r) => r.contractCode === c.code && !isClosed(r)).length

  // ?tab=<old key> opens the tab that holds it, then scrolls to that section
  useEffect(() => {
    if (section) document.getElementById(`sec-${section}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [tab, section])

  return {
    tab,
    section,
    can,
    go,
    items: tabItems(tabs, c, openReports, can),
    Active: tabs.find((t) => t.key === tab)!.C,
  }
}
