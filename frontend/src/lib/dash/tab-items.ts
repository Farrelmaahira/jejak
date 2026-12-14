import type { TabItem } from '@/interfaces/dash'
import type { DContract } from '@/interfaces/db'
import { openCritical } from '@/lib/db/open-critical'

interface Tab {
  key: string
  label: string
}

/* Tab strip of a contract: each tab with its badge (open items) and whether its part is done. */
export function tabItems(tabs: Tab[], c: DContract, openReports: number, can: (section: string) => boolean): TabItem[] {
  const s = c.signatures
  return tabs.map((t) => ({
    key: t.key,
    label: t.label,
    badge:
      t.key === 'laporan'
        ? openReports
        : t.key === 'dokumen'
          ? (can('audit') ? openCritical(c) : 0) + c.reviews.filter((r) => !r.resolved).length
          : undefined,
    done: t.key === 'dokumen' && Boolean(s.desa && s.pihak && s.meterai && c.spk),
  }))
}
