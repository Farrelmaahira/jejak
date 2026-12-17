'use client'

import type { Audit } from '@/interfaces/drafting'
import { fmtDate } from '@/lib/dates/fmt-date'
import Badge from '@/components/atoms/Badge'
import Btn from '@/components/atoms/Btn'
import { CARD, SCORE_NUM, SEV, SIDE_CARD, scoreTone, sevBadge, USULAN } from '@/data/audit-tone'

interface AuditPanelProps {
  audit: Audit
  onApply?: (id: string) => void
  onDismiss?: (id: string) => void
  readOnly?: boolean
  /* the findings come from the AI server, not the local rules */
  fromServer?: boolean
  /* suggestions about one clause are shown under that clause (ClauseList), so only the general ones are listed here */
  inline?: boolean
  /* "Periksa ulang dengan AI" */
  onRecheck?: () => void
  checking?: boolean
}

/* A short summary of the AI's suggestions: how many are open, the general ones, and a new check. Never sticky, never its own scroll area.
   The score and the red/blue cards show how serious each point is; sending stays the person's choice. */
export default function AuditPanel({ audit, onApply, onDismiss, readOnly, fromServer, inline, onRecheck, checking }: AuditPanelProps) {
  const open = audit.findings.filter((f) => !f.applied)
  const listed = inline ? open.filter((f) => !f.clauseKey) : open
  const done = audit.findings.filter((f) => f.applied && (!inline || !f.clauseKey))
  return (
    <aside className={SIDE_CARD}>
      <div className="items-center flex gap-14">
        <strong className={`${SCORE_NUM} ${scoreTone(audit.score)}`}>{audit.score}</strong>
        <span className="grid text-[1.4rem]">
          Skor audit AI
          <small className="text-[1.2rem] text-dim">Diperiksa {fmtDate(audit.at)}</small>
        </span>
      </div>
      <strong className="text-[2rem] font-[450]">{open.length ? `${open.length} saran AI` : 'Tidak ada saran terbuka'}</strong>
      <p className="text-[1.4rem] leading-[1.5]">AI hanya memberi saran. Keputusan tetap di Anda.</p>
      {inline && open.length > listed.length && <p className="text-[1.35rem] leading-[1.5] text-dim">Saran untuk tiap pasal ada tepat di bawah pasalnya.</p>}
      {listed.length + done.length > 0 && (
        <ul className="grid gap-8 list-none list-outside d-findings">
          {listed.map((f) => (
            <li key={f.id} className={`${CARD} ${SEV[f.severity]}`}>
              <Badge tone={sevBadge(f.severity).tone}>{sevBadge(f.severity).label}</Badge>
              <strong>{f.title}</strong>
              <p>{f.text}</p>
              {f.usulan && <p className={USULAN}>Usulan isi: {f.usulan}</p>}
              {!readOnly && (
                <div className="flex flex-wrap gap-8">
                  {f.fixable && onApply && <Btn small onClick={() => onApply(f.id)}>Terapkan</Btn>}
                  {onDismiss && <Btn small variant="ghost" onClick={() => onDismiss(f.id)}>Abaikan</Btn>}
                </div>
              )}
            </li>
          ))}
          {done.map((f) => (
            <li key={f.id} className="items-center flex flex-wrap gap-8 text-dim py-4">
              <Badge tone="done">Diperbaiki</Badge>
              <strong className="font-[450]">{f.title}</strong>
            </li>
          ))}
        </ul>
      )}
      {onRecheck && (
        <div>
          <Btn small variant="ghost" icon="refresh" onClick={onRecheck} disabled={checking}>
            {checking ? 'Memeriksa ulang…' : 'Periksa ulang dengan AI'}
          </Btn>
        </div>
      )}
      <p className="text-[1.25rem] leading-[1.5] text-dim">{fromServer ? 'Diperiksa oleh AI server. Server memeriksa ulang saat kontrak dikirim.' : 'Pemeriksaan ini memakai aturan contoh dan perlu diperiksa ahli hukum.'}</p>
    </aside>
  )
}
