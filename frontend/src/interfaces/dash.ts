import type { ActionKind } from '@/interfaces/db'
import type { DContract } from '@/interfaces/db'
import type { Session } from '@/interfaces/auth'
import type { TerminListItem } from '@/interfaces/api'

export interface TabItem { key: string; label: string; badge?: number; done?: boolean }

export interface ReportOption { kind: ActionKind; label: string; variant: 'primary' | 'dark' | 'ghost' | 'danger'; needsText: boolean; fallback?: string }

export interface Todo { key: string; c: DContract; text: string; tab: string; tone: 'blue' | 'red' | 'ink'; when?: string }

export type KontrakFilter = 'semua' | 'tindakan' | 'draf' | 'proses' | 'aktif' | 'selesai' | 'batal'

export type LaporanFilter = 'perlu' | 'semua' | 'proses' | 'selesai'

export interface TerminLine { rows: TerminListItem[] }

export type AuditFilter = 'semua' | 'kontrak' | 'laporan' | 'akun'

export interface TabProps {
  c: DContract
  session: Session
  /* switch tab; an old tab key (e.g. 'segel') opens its tab and scrolls to that section */
  go: (tab: string) => void
  /* the section asked for in the address, if any */
  section: string | null
  /* whether this role sees a section (old tab key) */
  can: (section: string) => boolean
}

/* Progress and term sections share one GET /contracts/{id}/termin */
export interface TerminSectionProps {
  c: DContract
  session: Session
  server: boolean
  reload: () => void
}

export interface DashCtx {
  session: Session
}

export interface NavItem {
  to: string
  label: string
  icon: string
  badge?: number
  note?: string
  end?: boolean
}

export interface NavCounts {
  reports: number
  contracts: number
}
