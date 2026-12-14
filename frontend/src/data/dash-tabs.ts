import type { ReactNode } from 'react'
import type { TabProps } from '@/interfaces/dash'
import RingkasanTab from '@/components/organisms/RingkasanTab'
import DokumenTab from '@/components/organisms/DokumenTab'
import ProgresTerminTab from '@/components/organisms/ProgresTerminTab'
import LaporanTab from '@/components/organisms/LaporanTab'

/* The four tabs of a contract and the sections (old tab keys) each one holds */
export const allTabs: { key: string; label: string; sections: string[]; C: (p: TabProps) => ReactNode }[] = [
  { key: 'ringkasan', label: 'Ringkasan', sections: ['ringkasan', 'publikasi', 'segel', 'riwayat'], C: RingkasanTab },
  { key: 'dokumen', label: 'Dokumen & Tanda Tangan', sections: ['draf', 'audit', 'peninjauan', 'tanda-tangan', 'spk'], C: DokumenTab },
  { key: 'progres', label: 'Progres & Termin', sections: ['progres', 'termin'], C: ProgresTerminTab },
  { key: 'laporan', label: 'Laporan Warga', sections: ['laporan'], C: LaporanTab },
]

/* old key -> tab, so links like ?tab=segel or nextStep().tab still land in the right place */
export const tabAliases: Record<string, string> = Object.fromEntries(allTabs.flatMap((t) => t.sections.map((s) => [s, t.key])))

export const tabOf = (key: string) => tabAliases[key] ?? key
