import { useEffect } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { allTabs } from '@/data/dash-tabs'
import { contractHref, fromSegments } from '@/lib/dash/contract-href'
import { sectionsFor } from '@/data/dash'
import type { Session } from '@/interfaces/auth'
import type { DContract } from '@/interfaces/db'
import { tabItems } from '@/lib/dash/tab-items'
import { allReports } from '@/lib/db/all-reports'
import { db } from '@/lib/db/db'
import { isPublic } from '@/lib/db/is-public'
import { signedOrLater } from '@/lib/dash/signed-or-later'
import { isClosed } from '@/lib/db/is-closed'

/* The tabs a role sees on a contract, the one picked in the address (/<bagian>), and a way to switch.
   A tab appears only once its stage is reached: work and payments after signing, citizen reports once the contract is public (or already has reports). */
export function useContractTabs(c: DContract, session: Session) {
  const d = db.use()
  const allow = sectionsFor[session.role.role]
  const can = (s: string) => !allow || allow.includes(s)
  const reports = allReports(d).filter((r) => r.contractCode === c.code)
  const openReports = reports.filter((r) => !isClosed(r)).length
  const reached: Record<string, boolean> = { pekerjaan: signedOrLater(c.status), laporan: isPublic(c) || reports.length > 0 }
  const tabs = allTabs.filter((t) => t.sections.some(can) && reached[t.key] !== false)
  const router = useRouter()
  const { bagian } = useParams<{ bagian?: string[] }>()
  // the part in the address (/dashboard/kontrak/<number>/<bagian>); an unknown one is sent back to the base by useContractLookup
  const at = fromSegments(bagian)
  const tab = at && tabs.some((t) => t.key === at.tab) ? at.tab : tabs[0].key
  const section = at?.section ?? null
  const go = (name: string) => router.replace(contractHref(c, name), { scroll: false })

  // the part's own section scrolls into view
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
