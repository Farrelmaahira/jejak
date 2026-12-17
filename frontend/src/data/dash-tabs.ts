import type { ReactNode } from 'react'
import type { TabProps } from '@/interfaces/dash'
import RingkasanTab from '@/components/organisms/RingkasanTab'
import DokumenTab from '@/components/organisms/DokumenTab'
import ProgresTerminTab from '@/components/organisms/ProgresTerminTab'
import LaporanTab from '@/components/organisms/LaporanTab'
import { tabSections } from '@/lib/dash/contract-href'

/* The four tabs of a contract (keys as in ?tab=) and the sections (#hash) each one holds, from lib/dash/contract-href */
export const allTabs: { key: string; label: string; sections: string[]; C: (p: TabProps) => ReactNode }[] = [
  { key: 'ringkasan', label: 'Ringkasan', sections: tabSections.ringkasan, C: RingkasanTab },
  { key: 'isi', label: 'Isi & tanda tangan', sections: tabSections.isi, C: DokumenTab },
  { key: 'pekerjaan', label: 'Pekerjaan & pembayaran', sections: tabSections.pekerjaan, C: ProgresTerminTab },
  { key: 'laporan', label: 'Laporan warga', sections: tabSections.laporan, C: LaporanTab },
]

