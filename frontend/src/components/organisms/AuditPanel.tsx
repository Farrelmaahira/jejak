'use client'

import type { Audit } from '@/interfaces/drafting'
import { fmtDate } from '@/lib/dates/fmt-date'
import Badge from '@/components/atoms/Badge'
import Btn from '@/components/atoms/Btn'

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
   The score reads as completeness, not as a pass or fail: the decision stays with the person. */
export default function AuditPanel({ audit, onApply, onDismiss, readOnly, fromServer, inline, onRecheck, checking }: AuditPanelProps) {
  const open = audit.findings.filter((f) => !f.applied)
  const listed = inline ? open.filter((f) => !f.clauseKey) : open
  return (
    <aside className="bg-white border-[0.15rem] border-ink border-solid rounded-[2rem] [box-shadow:0.6rem_0.6rem_0_var(--color-ink)] grid gap-14 p-20">
      <div className="grid gap-2">
        <strong className="text-[3.2rem] font-[350] tracking-[-0.03em] leading-[1.1]">{open.length ? `${open.length} saran AI` : 'Tidak ada saran'}</strong>
        <small className="text-[1.3rem] text-dim">
          Kelengkapan isi {audit.score} dari 100, diperiksa {fmtDate(audit.at)}
        </small>
      </div>
      <p className="text-[1.4rem] leading-[1.5]">AI hanya memberi saran. Keputusan tetap di Anda.</p>
      {inline && open.length > listed.length && <p className="text-[1.35rem] leading-[1.5] text-dim">Saran untuk tiap pasal ada tepat di bawah pasalnya.</p>}
      {listed.length > 0 && (
        <ul className="grid gap-8 list-none list-outside [&>li]:bg-soft [&>li]:rounded-[1.2rem] [&>li]:grid [&>li]:gap-6 [&>li]:justify-items-start [&>li]:py-12 [&>li]:px-14 [&_strong]:font-[450] [&_p]:text-[1.35rem] [&_p]:leading-[1.5]">
          {listed.map((f) => (
            <li key={f.id}>
              <Badge tone={f.severity === 'kritis' ? 'blue' : 'tint'}>Saran AI</Badge>
              <strong>{f.title}</strong>
              <p>{f.text}</p>
              {!readOnly && (
                <div className="flex flex-wrap gap-8">
                  {f.fixable && onApply && <Btn small onClick={() => onApply(f.id)}>Terapkan</Btn>}
                  {onDismiss && <Btn small variant="ghost" onClick={() => onDismiss(f.id)}>Abaikan</Btn>}
                </div>
              )}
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
