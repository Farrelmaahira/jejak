import type { DContract } from '@/interfaces/db'
import type { KontrakFilter } from '@/interfaces/dash'

/* The filter group of a contract, the same split as the five status labels (data/db statusLabels) */
export const groupOf = (c: DContract): Exclude<KontrakFilter, 'semua' | 'tindakan'> =>
  c.status === 'draf' || c.status === 'diaudit' ? 'draf' : c.status === 'ditinjau' ? 'proses' : c.status === 'selesai' ? 'selesai' : c.status === 'dibatalkan' ? 'batal' : 'aktif'
