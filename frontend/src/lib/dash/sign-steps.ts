import { statusOrder } from '@/data/db'
import type { RoleKey } from '@/interfaces/auth'
import type { DContract } from '@/interfaces/db'
import { fmtDateTime } from '@/lib/dates/fmt-date-time'
import { counterpartyById } from '@/lib/master/counterparty-by-id'
import { villageById } from '@/lib/master/village-by-id'

export type SignKey = 'desa' | 'pihak'

export interface SignStep {
  key: SignKey
  title: string
  who: string
  /* who signed and when, once done */
  done: string | null
  /* this role can do it now */
  can: boolean
  label: string
  /* why it cannot be done yet */
  wait: string | null
  /* a drawn signature is still needed (false when only the e-meterai is missing) */
  pad: boolean
}

/* Two signing steps: the village (head's signature + e-meterai in one click), then the second party. */
export function signSteps(c: DContract, role: RoleKey): SignStep[] {
  const s = c.signatures
  const approved = c.reviewDecision === 'setuju' || statusOrder.indexOf(c.status) >= statusOrder.indexOf('ditandatangani')
  return [
    {
      key: 'desa',
      title: 'Tanda tangan desa + e-meterai',
      who: `Kepala Desa ${villageById(c.villageId)?.name} · e-meterai Rp10.000 (simulasi)`,
      done: s.desa && s.meterai ? `${s.desa.by} · ${fmtDateTime(s.desa.at)} · e-meterai ${s.meterai.serial}` : null,
      can: role === 'perangkat_desa' && approved && !(s.desa && s.meterai),
      label: s.desa ? 'Bubuhkan e-meterai' : 'Tanda tangani & bubuhkan e-meterai',
      wait: approved ? null : 'Menunggu persetujuan pihak kedua',
      pad: !s.desa,
    },
    {
      key: 'pihak',
      title: 'Tanda tangan pihak kedua',
      who: counterpartyById(c.counterpartyId)?.name ?? 'Pihak kedua',
      done: s.pihak ? `${s.pihak.by} · ${fmtDateTime(s.pihak.at)}` : null,
      can: role === 'pihak_kedua' && approved && Boolean(s.desa && s.meterai) && !s.pihak,
      label: 'Tanda tangani',
      wait: s.desa && s.meterai ? null : 'Setelah desa menandatangani dan membubuhkan e-meterai',
      pad: true,
    },
  ]
}
