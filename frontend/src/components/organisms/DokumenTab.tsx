'use client'

import type { ReactNode } from 'react'
import Btn from '@/components/atoms/Btn'
import PageSection from '@/components/molecules/PageSection'
import AuditAiSection from '@/components/organisms/AuditAiSection'
import DrafVersiSection from '@/components/organisms/DrafVersiSection'
import LetterPanel from '@/components/organisms/LetterPanel'
import PeninjauanSection from '@/components/organisms/PeninjauanSection'
import SpkSection from '@/components/organisms/SpkSection'
import TandaTanganSection from '@/components/organisms/TandaTanganSection'
import { signedOrLater } from '@/lib/dash/signed-or-later'
import { nextStep } from '@/lib/db/next-step'
import type { DContract } from '@/interfaces/db'
import type { Session } from '@/interfaces/auth'

interface DokumenTabProps {
  c: DContract
  session: Session
  go: (tab: string) => void
  section: string | null
  can: (section: string) => boolean
}

/* The contract text and its signing, one part at a time so the page stays short: review (Direview), signatures and the work order (Ditandatangani),
   or the text itself (clauses until it is agreed, the document card after). Audit AI opens on demand under the clauses. */
export default function DokumenTab(p: DokumenTabProps) {
  const { c, section, can, go, session } = p
  const sent = c.status !== 'draf' && c.status !== 'diaudit'
  const signed = signedOrLater(c.status)
  // the village answers a revision request next to the clauses it edits (see DrafVersiSection)
  const revising = session.role.role === 'perangkat_desa' && c.status === 'ditinjau' && c.reviewDecision === 'revisi'
  // kept in the address (…/audit), so links to the AI suggestions open it directly
  const auditOpen = section === 'audit'
  const active = nextStep(c)?.tab
  const reviewDone = c.reviewDecision === 'setuju' || signed

  const part = (key: string, title: string, body: ReactNode) => (
    <PageSection key={key} id={`sec-${key}`} title={title}>
      {body}
    </PageSection>
  )
  const review = can('peninjauan') && sent && !revising && part('peninjauan', 'Tinjauan pihak kedua', <PeninjauanSection {...p} />)
  const sign = can('tanda-tangan') && reviewDone && part('tanda-tangan', 'Tanda tangan', <TandaTanganSection {...p} />)
  const spk = can('spk') && signed && part('spk', 'Surat perintah kerja', <SpkSection {...p} />)
  const letter = reviewDone && <div id="sec-draf" className="scroll-mt-90"><LetterPanel c={c} /></div>
  const draft = can('draf') && !reviewDone && (
    <PageSection
      id="sec-draf"
      title="Isi kontrak"
      action={
        // server contracts are checked in the AI panel below the clauses; the separate local check is only for local drafts
        can('audit') && !c.apiId && (!sent || revising) && (
          <Btn small variant={auditOpen ? 'dark' : 'ghost'} icon={auditOpen ? 'close' : 'search'} onClick={() => go(auditOpen ? 'isi' : 'audit')}>
            {auditOpen ? 'Tutup pemeriksaan AI' : 'Periksa dengan AI'}
          </Btn>
        )
      }
    >
      <DrafVersiSection {...p} />
    </PageSection>
  )
  const audit = can('audit') && auditOpen && !reviewDone && part('audit', 'Pemeriksaan AI', <AuditAiSection {...p} />)

  // one part at a time: the one the stage (or the address) asks for, else the step due now, else the contract text
  const want = section ?? active
  const signing = (sign || spk) && (
    <>
      {sign}
      {spk}
    </>
  )
  const picked = want === 'peninjauan' ? review : want === 'tanda-tangan' || want === 'spk' ? signing : null
  return (
    <>
      {picked || (
        <>
          {draft}
          {audit}
          {letter}
        </>
      )}
    </>
  )
}
