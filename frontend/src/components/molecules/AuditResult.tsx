import { useState } from 'react'
import type { ApiFinding, ContractAudit } from '@/interfaces/api'
import type { Clause } from '@/interfaces/drafting'
import Badge from '@/components/atoms/Badge'
import Btn from '@/components/atoms/Btn'

interface AuditResultProps {
  audit: ContractAudit
  clauses?: Clause[]
  /* "Terapkan": open the clauses with this suggestion's text already in (the person still saves) */
  onApply?: (f: ApiFinding) => void
  /* "Ubah pasal ini": open the clauses to edit by hand */
  onEdit?: () => void
}

/* The AI's suggestions on the latest text, each with what can be done about it; "Abaikan" hides one here.
   Completeness is shown as a plain number, not as a pass or fail: the decision stays with the person. */
export default function AuditResult({ audit, clauses = [], onApply, onEdit }: AuditResultProps) {
  const [hidden, setHidden] = useState<number[]>([])
  const name = (kode: string) => (kode ? (clauses.find((c) => c.key === kode)?.title ?? `Pasal ${kode}`) : 'Seluruh kontrak')
  const shown = audit.findings.map((f, i) => ({ f, i })).filter(({ i }) => !hidden.includes(i))
  return (
    <div className="grid gap-14">
      <div className="grid gap-2" title={audit.model ? `Model: ${audit.model}` : undefined}>
        <strong className="text-[3.2rem] font-[350] tracking-[-0.03em] leading-[1.1]">{shown.length ? `${shown.length} saran AI` : 'Tidak ada saran'}</strong>
        <small className="text-[1.3rem] text-dim">Kelengkapan isi {Math.round(audit.skor)} dari 100</small>
      </div>
      <p className="text-[1.4rem] leading-[1.5]">AI hanya memberi saran. Keputusan tetap di Anda.</p>
      <ul className="grid gap-8 list-none list-outside [&>li]:bg-soft [&>li]:rounded-[1.2rem] [&>li]:grid [&>li]:gap-6 [&>li]:justify-items-start [&>li]:py-12 [&>li]:px-14 [&_strong]:font-[450] [&_p]:text-[1.35rem] [&_p]:leading-[1.5]">
        {shown.map(({ f, i }) => (
          <li key={i}>
            <Badge tone={f.tingkat === 'kritis' ? 'blue' : 'tint'}>Saran AI</Badge>
            <strong>{name(f.kodePasal)}</strong>
            <p>{f.pesan}</p>
            {f.usulan && <p className="bg-white rounded-[1rem] py-8 px-12">Usulan isi: {f.usulan}</p>}
            {(onApply || onEdit) && (
              <div className="flex flex-wrap gap-8">
                {f.usulan && f.kodePasal && onApply ? <Btn small onClick={() => onApply(f)}>Terapkan</Btn> : onEdit && <Btn small onClick={onEdit}>Ubah pasal ini</Btn>}
                <Btn small variant="ghost" onClick={() => setHidden((h) => [...h, i])}>Abaikan</Btn>
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}
