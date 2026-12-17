import { useEffect } from 'react'
import { allTabs } from '@/data/dash-tabs'
import { locate } from '@/lib/dash/contract-href'
import { sectionsFor } from '@/data/dash'
import { useQueryTab } from '@/hooks/use-query-tab'
import type { Session } from '@/interfaces/auth'
import type { DContract } from '@/interfaces/db'
import { tabItems } from '@/lib/dash/tab-items'
import { allReports } from '@/lib/db/all-reports'
import { db } from '@/lib/db/db'
import { isPublic } from '@/lib/db/is-public'
import { signedOrLater } from '@/lib/dash/signed-or-later'
import { isClosed } from '@/lib/db/is-closed'

/* The tabs a role sees on a contract, the one picked in the address (?tab=), and a way to switch.
   A tab appears only once its stage is reached: work and payments after signing, citizen reports once the contract is public (or already has reports). */
export function useContractTabs(c: DContract, session: Session) {
  const d = db.use()
  const allow = sectionsFor[session.role.role]
  const can = (s: string) => !allow || allow.includes(s)
  const reports = allReports(d).filter((r) => r.contractCode === c.code)
  const openReports = reports.filter((r) => !isClosed(r)).length
  const reached: Record<string, boolean> = { pekerjaan: signedOrLater(c.status), laporan: isPublic(c) || reports.length > 0 }
  const tabs = allTabs.filter((t) => t.sections.some(can) && reached[t.key] !== false)
  const { tab, section, go } = useQueryTab(tabs.map((t) => t.key), locate)

  // #<section> scrolls to that part of the tab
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
