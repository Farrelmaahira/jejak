import type { Kop } from '@/interfaces/drafting'

export interface LetterParty {
  name: string
  contact?: string
  address?: string
  npwp?: string
  type?: string
}

const dash = (s?: string) => (s && s.trim() ? s : '-')

// what the person signing for the second party is called, by the kind of party
export const positionOf = (type?: string) => (type === 'BUMDes' ? 'Direktur BUMDes' : type === 'Penerima hibah' ? 'Ketua' : 'Direktur/Pemilik')

/* The two parties as label/value rows, the way a village agreement lists them; empty values read "-" */
export function partyRows(kop: Kop, head: string, p: LetterParty) {
  return [
    {
      as: 'PIHAK PERTAMA',
      rows: [['Nama', dash(head)], ['Jabatan', `Kepala Desa ${kop.desa}`], ['Alamat', kop.alamat || `Kantor Desa ${kop.desa}`]],
    },
    {
      as: 'PIHAK KEDUA',
      rows: [['Nama', dash(p.contact || p.name)], ['Jabatan', positionOf(p.type)], ['Perusahaan', dash(p.name)], ['Alamat', dash(p.address)], ['NPWP', dash(p.npwp)]],
    },
  ]
}
