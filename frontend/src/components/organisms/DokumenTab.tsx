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
import { fmtDate } from '@/lib/dates/fmt-date'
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

// every finished-stage line looks the same, open or closed
const FOLD = 'grid gap-20 [&>summary]:cursor-pointer [&>summary]:text-[1.5rem] [&>summary]:text-ink [&>summary]:py-6 [&>summary:hover]:text-blue'

/* Ordered by stage: the step that is due now comes first (signing included), then the contract text once (clauses until it is agreed, the document card after),
   and the stages already done as one folded line each at the bottom. Audit AI opens on demand. */
export default function DokumenTab(p: DokumenTabProps) {
  const { c, section, can, go, session } = p
  const sent = c.status !== 'draf' && c.status !== 'diaudit'
  const signed = signedOrLater(c.status)
  // the village answers a revision request next to the clauses it edits (see DrafVersiSection)
  const revising = session.role.role === 'perangkat_desa' && c.status === 'ditinjau' && c.reviewDecision === 'revisi'
  // kept in the address (?tab=audit), so links to the AI suggestions open it directly
  const auditOpen = section === 'audit'
  const active = nextStep(c)?.tab
  const reviewDone = c.reviewDecision === 'setuju' || signed
  const s = c.signatures

  const part = (key: string, title: string, body: ReactNode) => (
    <PageSection key={key} id={`sec-${key}`} title={title}>
      {body}
    </PageSection>
  )
  const review = can('peninjauan') && sent && !revising && part('peninjauan', 'Tinjauan pihak kedua', <PeninjauanSection {...p} />)
  const sign = can('tanda-tangan') && reviewDone && part('tanda-tangan', 'Tanda tangan', <TandaTanganSection {...p} />)
  const spk = can('spk') && signed && part('spk', 'Surat perintah kerja', <SpkSection {...p} />)
  const now = { peninjauan: review, 'tanda-tangan': sign, spk }[active ?? '']

  // finished stages, one line each; the part itself opens on click (or when a link asks for it)
  const done: { key: string; line: string; body: ReactNode }[] = []
  if (reviewDone && active !== 'peninjauan' && review) done.push({ key: 'peninjauan', line: `Ditinjau pihak kedua: disetujui, ${c.reviews.length} komentar`, body: review })
  if (signed && active !== 'tanda-tangan' && sign) done.push({ key: 'tanda-tangan', line: `Ditandatangani kedua pihak: ${fmtDate((s.pihak ?? s.desa)?.at ?? '')}${s.meterai ? `, e-meterai ${s.meterai.serial}` : ''}`, body: sign })

  return (
    <>
      {now}
      {can('draf') && !reviewDone && (
        <PageSection
          id="sec-draf"
          title="Isi kontrak"
          action={
            // server contracts are checked in the AI panel below the clauses; the separate local check is only for local drafts
            can('audit') && !c.apiId && (!sent || revising) && (
              <Btn small variant={auditOpen ? 'dark' : 'ghost'} icon={auditOpen ? 'close' : 'search'} onClick={() => go(auditOpen ? 'dokumen' : 'audit')}>
                {auditOpen ? 'Tutup pemeriksaan AI' : 'Periksa dengan AI'}
              </Btn>
            )
          }
        >
          <DrafVersiSection {...p} />
        </PageSection>
      )}
      {can('audit') && auditOpen && !reviewDone && part('audit', 'Pemeriksaan AI', <AuditAiSection {...p} />)}
      {reviewDone && <div id="sec-draf" className="scroll-mt-90"><LetterPanel c={c} /></div>}
      {/* parts still open that are not the current step (e.g. the review while the village revises) */}
      {active !== 'peninjauan' && !reviewDone && review}
      {active !== 'tanda-tangan' && !signed && sign}
      {active !== 'spk' && spk}
      {done.length > 0 && (
        <div className="grid gap-12">
          {done.map((d) => (
            <details key={d.key} open={section === d.key} className={FOLD}>
              <summary>{d.line}</summary>
              {d.body}
            </details>
          ))}
        </div>
      )}
    </>
  )
}
