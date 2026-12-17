import { useState } from 'react'
import Badge from '@/components/atoms/Badge'
import Btn from '@/components/atoms/Btn'
import Hint from '@/components/atoms/Hint'
import type { Audit, Clause } from '@/interfaces/drafting'
import { CARD, SEV, sevBadge, USULAN } from '@/data/audit-tone'
import { useTextTools } from '@/hooks/use-text-tools'
import { plainText } from '@/lib/letter/clause-parts'

interface ClauseListProps {
  clauses: Clause[]
  audit: Audit
  onEdit: (key: string, text: string) => void
  /* put the AI's proposed text in its clause */
  onApply?: (findingId: string) => void
  /* hide an AI suggestion the person does not follow */
  onDismiss?: (findingId: string) => void
}

const FIELD =
  '[&_textarea]:bg-white [&_textarea]:border-[0.15rem] [&_textarea]:border-[#d6d6d2] [&_textarea]:border-solid [&_textarea]:rounded-[1.2rem] [&_textarea]:text-ink [&_textarea]:text-[1.5rem] [&_textarea]:min-h-48 [&_textarea]:[outline:none] [&_textarea]:py-10 [&_textarea]:px-14 [&_textarea]:w-full [&_textarea]:leading-[1.5] [&_textarea]:resize-y [&_textarea:focus]:border-blue [&_textarea:focus]:[box-shadow:0.3rem_0.3rem_0_var(--color-blue)]'

/* The clauses of an AI draft, each with an "Ubah" button and, right below it, the AI's suggestions for that clause:
   "Terapkan" puts the proposed text in (when the AI wrote one), "Ubah pasal ini" opens the text, "Abaikan" hides the suggestion. */
export default function ClauseList({ clauses, audit, onEdit, onApply, onDismiss }: ClauseListProps) {
  const [open, setOpen] = useState<string | null>(null)
  // one clause is open at a time, so one set of writing tools
  const { ref: textRef, bold, item } = useTextTools(clauses.find((c) => c.key === open)?.text ?? '', (t) => open && onEdit(open, t))
  return (
    <ol className={`${FIELD} d-findings grid gap-8 list-none list-outside [&>li]:border-[0.15rem] [&>li]:border-solid [&>li]:rounded-[1.4rem] [&>li]:grid [&>li]:gap-10 [&>li]:py-14 [&>li]:px-16 [&>li>p]:text-[1.5rem] [&>li>p]:leading-[1.6]`}>
      {clauses.map((c, i) => {
        const tips = audit.findings.filter((f) => f.clauseKey === c.key)
        const pending = tips.filter((f) => !f.applied)
        const editing = open === c.key
        return (
          <li key={c.key} className={pending.some((f) => f.severity === 'kritis') ? 'border-red' : pending.length ? 'border-blue' : 'border-[#ececea]'}>
            <div className="items-center flex flex-wrap gap-10 [&>strong]:flex-1 [&>strong]:font-[450]">
              {/* styled on itself, not as [&>span]: the Badge next to it is a span too */}
              <span className="text-[1.2rem] tracking-[0.04em] text-dim uppercase">Pasal {i + 1}</span>
              <strong>{c.title}</strong>
              {tips.length > pending.length && <Badge tone="done">Diperbaiki</Badge>}
              <Btn small variant="ghost" icon={editing ? 'check' : 'sign'} onClick={() => setOpen(editing ? null : c.key)}>
                {editing ? 'Selesai' : 'Ubah'}
              </Btn>
            </div>
            {editing ? (
              <div className="grid gap-6">
                <div className="flex flex-wrap gap-6 items-center" role="toolbar" aria-label="Alat tulis pasal">
                  <Btn small variant="ghost" label="Tebalkan teks yang dipilih" onClick={bold}>Tebal</Btn>
                  <Btn small variant="ghost" label="Tambah butir bernomor" onClick={item}>Daftar bernomor</Btn>
                </div>
                <textarea ref={textRef} rows={5} value={c.text} onChange={(e) => onEdit(c.key, e.target.value)} aria-label={`Isi pasal ${c.title}`} />
                <Hint>
                  {c.plain}
                  {c.legal && ` Dasar: ${c.legal}.`}
                </Hint>
              </div>
            ) : (
              <p className="whitespace-pre-line">{plainText(c.text)}</p>
            )}
            {pending.map((f) => (
              <div key={f.id} className={`${CARD} ${SEV[f.severity]}`}>
                <Badge tone={sevBadge(f.severity).tone}>{sevBadge(f.severity).label}</Badge>
                <p>{f.text}</p>
                {f.usulan && <p className={USULAN}>Usulan isi: {f.usulan}</p>}
                <div className="flex flex-wrap gap-8">
                  {f.usulan && onApply ? (
                    <Btn small onClick={() => onApply(f.id)}>Terapkan</Btn>
                  ) : (
                    <Btn small onClick={() => setOpen(c.key)}>Ubah pasal ini</Btn>
                  )}
                  {onDismiss && <Btn small variant="ghost" onClick={() => onDismiss(f.id)}>Abaikan</Btn>}
                </div>
              </div>
            ))}
          </li>
        )
      })}
    </ol>
  )
}
