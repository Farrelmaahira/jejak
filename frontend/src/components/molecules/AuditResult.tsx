import { useState } from 'react'
import type { ApiFinding, ContractAudit } from '@/interfaces/api'
import type { Clause } from '@/interfaces/drafting'
import Badge from '@/components/atoms/Badge'
import Btn from '@/components/atoms/Btn'
import { CARD, SCORE_NUM, SEV, scoreTone, sevBadge, USULAN } from '@/data/audit-tone'

interface AuditResultProps {
  audit: ContractAudit
  clauses?: Clause[]
  /* "Terapkan": open the clauses with this suggestion's text already in (the person still saves) */
  onApply?: (f: ApiFinding) => void
  /* "Ubah pasal ini": open the clauses to edit by hand */
  onEdit?: () => void
}

/* The AI's suggestions on the latest text, each with what can be done about it; "Abaikan" hides one here.
   The score and the red/blue cards show how serious each point is; sending stays the person's choice. */
export default function AuditResult({ audit, clauses = [], onApply, onEdit }: AuditResultProps) {
  const [hidden, setHidden] = useState<number[]>([])
  const name = (kode: string) => (kode ? (clauses.find((c) => c.key === kode)?.title ?? `Pasal ${kode}`) : 'Seluruh kontrak')
  const shown = audit.findings.map((f, i) => ({ f, i })).filter(({ i }) => !hidden.includes(i))
  return (
    <div className="grid gap-14">
      <div className="items-center flex flex-wrap gap-14">
        <strong className={`${SCORE_NUM} ${scoreTone(audit.skor)}`}>{Math.round(audit.skor)}</strong>
        <span className="grid text-[1.4rem]">
          Skor audit AI
          <small className="text-[1.2rem] text-dim">Model: {audit.model || 'tidak disebutkan server'}</small>
        </span>
      </div>
      <strong className="text-[2rem] font-[450]">{shown.length ? `${shown.length} saran AI` : 'Tidak ada saran'}</strong>
      <p className="text-[1.4rem] leading-[1.5]">AI hanya memberi saran. Keputusan tetap di Anda.</p>
      <ul className="grid gap-8 list-none list-outside d-findings">
        {shown.map(({ f, i }) => (
          <li key={i} className={`${CARD} ${SEV[f.tingkat]}`}>
            <Badge tone={sevBadge(f.tingkat).tone}>{sevBadge(f.tingkat).label}</Badge>
            <strong>{name(f.kodePasal)}</strong>
            <p>{f.pesan}</p>
            {f.usulan && <p className={USULAN}>Usulan isi: {f.usulan}</p>}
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
