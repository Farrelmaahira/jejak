import { useState } from 'react'
import Badge from '@/components/atoms/Badge'
import Btn from '@/components/atoms/Btn'
import Hint from '@/components/atoms/Hint'
import type { Audit, Clause } from '@/interfaces/drafting'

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
  return (
    <ol className={`${FIELD} grid gap-8 list-none list-outside [&>li]:border-[0.15rem] [&>li]:border-solid [&>li]:rounded-[1.4rem] [&>li]:grid [&>li]:gap-10 [&>li]:py-14 [&>li]:px-16 [&>li>p]:text-[1.5rem] [&>li>p]:leading-[1.6]`}>
      {clauses.map((c, i) => {
        const tips = audit.findings.filter((f) => f.clauseKey === c.key)
        const pending = tips.filter((f) => !f.applied)
        const editing = open === c.key
        return (
          <li key={c.key} className={pending.length ? 'border-blue' : 'border-[#ececea]'}>
            <div className="items-center flex flex-wrap gap-10 [&>span]:text-[1.2rem] [&>span]:tracking-[0.04em] [&>span]:text-dim [&>span]:uppercase [&>strong]:flex-1 [&>strong]:font-[450]">
              <span>Pasal {i + 1}</span>
              <strong>{c.title}</strong>
              {tips.length > pending.length && <Badge tone="done">Saran diterapkan</Badge>}
              <Btn small variant="ghost" icon={editing ? 'check' : 'sign'} onClick={() => setOpen(editing ? null : c.key)}>
                {editing ? 'Selesai' : 'Ubah'}
              </Btn>
            </div>
            {editing ? (
              <div className="grid gap-6">
                <textarea rows={5} value={c.text} onChange={(e) => onEdit(c.key, e.target.value)} aria-label={`Isi pasal ${c.title}`} />
                <Hint>
                  {c.plain}
                  {c.legal && ` Dasar: ${c.legal}.`}
                </Hint>
              </div>
            ) : (
              <p>{c.text}</p>
            )}
            {pending.map((f) => (
              <div key={f.id} className="bg-soft rounded-[1.2rem] grid gap-8 justify-items-start py-12 px-14 [&>p]:text-[1.4rem] [&>p]:leading-[1.5]">
                <Badge tone={f.severity === 'kritis' ? 'blue' : 'tint'}>Saran AI</Badge>
                <p>{f.text}</p>
                {f.usulan && <p className="bg-white rounded-[1rem] py-8 px-12">Usulan isi: {f.usulan}</p>}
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
