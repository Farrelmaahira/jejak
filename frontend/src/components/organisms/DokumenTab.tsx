'use client'

import Btn from '@/components/atoms/Btn'
import PageSection from '@/components/molecules/PageSection'
import AuditAiSection from '@/components/organisms/AuditAiSection'
import DrafVersiSection from '@/components/organisms/DrafVersiSection'
import PeninjauanSection from '@/components/organisms/PeninjauanSection'
import SpkSection from '@/components/organisms/SpkSection'
import TandaTanganSection from '@/components/organisms/TandaTanganSection'
import { signedOrLater } from '@/lib/dash/signed-or-later'
import type { DContract } from '@/interfaces/db'
import type { Session } from '@/interfaces/auth'

interface DokumenTabProps {
  c: DContract
  session: Session
  go: (tab: string) => void
  section: string | null
  can: (section: string) => boolean
}

/* The document from draft to SPK, in the order it happens; Audit AI opens on demand */
export default function DokumenTab(p: DokumenTabProps) {
  const { c, section, can, go } = p
  const sent = c.status !== 'draf' && c.status !== 'diaudit'
  // kept in the address (?tab=audit), so "Perbaiki temuan kritis" links open it directly
  const auditOpen = section === 'audit'

  return (
    <>
      {can('draf') && (
        <PageSection
          id="sec-draf"
          title="Draf & versi"
          action={
            can('audit') && (
              <Btn small variant={auditOpen ? 'dark' : 'ghost'} icon={auditOpen ? 'close' : 'search'} onClick={() => go(auditOpen ? 'dokumen' : 'audit')}>
                {auditOpen ? 'Tutup audit AI' : 'Audit AI'}
              </Btn>
            )
          }
        >
          <DrafVersiSection {...p} />
        </PageSection>
      )}
      {can('audit') && auditOpen && (
        <PageSection id="sec-audit" title="Audit AI">
          <AuditAiSection {...p} />
        </PageSection>
      )}
      {can('peninjauan') && (
        <PageSection id="sec-peninjauan" title="Peninjauan" locked={!sent && 'Peninjauan dimulai setelah desa mengirim draf ke pihak kedua.'}>
          <PeninjauanSection {...p} />
        </PageSection>
      )}
      {can('tanda-tangan') && (
        <PageSection id="sec-tanda-tangan" title="Tanda tangan" locked={!sent && 'Tanda tangan dibuka setelah draf dikirim dan disetujui pihak kedua.'}>
          <TandaTanganSection {...p} />
        </PageSection>
      )}
      {can('spk') && (
        <PageSection id="sec-spk" title="Surat perintah kerja" locked={!signedOrLater(c.status) && 'SPK diterbitkan setelah kontrak ditandatangani.'}>
          <SpkSection {...p} />
        </PageSection>
      )}
    </>
  )
}
