import type { ContractSignatures } from '@/interfaces/db'
import type { SignatureItem } from '@/lib/api/contracts'

/* Server signatures of one version -> the letter's signature slots: the drawing the server keeps (fileId) and the e-meterai it recorded on the village signature. */
export function serverSignatures(list: Pick<SignatureItem, 'peranPihak' | 'waktu' | 'fileId' | 'meterai'>[], second: string): ContractSignatures {
  const desa = list.find((s) => s.peranPihak === 'pertama')
  const pihak = list.find((s) => s.peranPihak === 'kedua')
  return {
    ...(desa ? { desa: { by: 'Kepala Desa', at: desa.waktu, ...(desa.fileId && { fileId: desa.fileId }) } } : {}),
    ...(desa?.meterai ? { meterai: { serial: desa.meterai.serial, at: desa.meterai.waktu } } : {}),
    ...(pihak ? { pihak: { by: second, at: pihak.waktu, ...(pihak.fileId && { fileId: pihak.fileId }) } } : {}),
  }
}
