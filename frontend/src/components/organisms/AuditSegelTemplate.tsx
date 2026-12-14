'use client'

import NotAllowed from '@/components/molecules/NotAllowed'
import PageHead from '@/components/molecules/PageHead'
import Tabs from '@/components/molecules/Tabs'
import JejakAuditSection from '@/components/organisms/JejakAuditSection'
import VerifikasiSegelSection from '@/components/organisms/VerifikasiSegelSection'
import { auditSegelTabs } from '@/data/audit-segel'
import { useDash } from '@/hooks/use-dash'
import { useQueryTab } from '@/hooks/use-query-tab'

/* One page for overseers: the audit trail and seal verification, switched by tab */
export default function AuditSegelTemplate() {
  const { session } = useDash()
  const tabs = auditSegelTabs.filter((t) => t.roles.includes(session.role.role))
  const { tab, go } = useQueryTab(tabs.map((t) => t.key))

  if (!tabs.length) return <NotAllowed />
  return (
    <>
      <PageHead label="Pengawasan" title={tabs.length > 1 ? 'Audit & Segel' : tabs[0].label} />
      {tabs.length > 1 && <Tabs items={tabs} value={tab} onChange={go} />}
      <div className="[animation:pop_0.3s_ease-out] grid gap-20" role="tabpanel">
        {tab === 'segel' ? <VerifikasiSegelSection /> : <JejakAuditSection />}
      </div>
    </>
  )
}
