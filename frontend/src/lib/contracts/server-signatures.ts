import type { ContractSignatures } from '@/interfaces/db'

/* Server signatures of one version -> the letter's signature slots. The server keeps no drawings, so the slots show the decorative stroke; the e-meterai is simulated from the village signature. */
export function serverSignatures(list: { id: number; peranPihak?: string; waktu: string }[], second: string): ContractSignatures {
  const desa = list.find((s) => s.peranPihak === 'pertama')
  const pihak = list.find((s) => s.peranPihak === 'kedua')
  return {
    ...(desa ? { desa: { by: 'Kepala Desa', at: desa.waktu }, meterai: { serial: `SIM-10000-${desa.id}`, at: desa.waktu } } : {}),
    ...(pihak ? { pihak: { by: second, at: pihak.waktu } } : {}),
  }
}
