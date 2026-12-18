'use client'

import Btn from '@/components/atoms/Btn'
import FormAlert from '@/components/atoms/FormAlert'
import Chips from '@/components/molecules/Chips'
import DateFilter from '@/components/molecules/DateFilter'
import Empty from '@/components/molecules/Empty'
import Panel from '@/components/molecules/Panel'
import SearchBox from '@/components/molecules/SearchBox'
import AuditTrailTable from '@/components/organisms/AuditTrailTable'
import { useAuditTrail } from '@/hooks/use-audit-trail'
import { useDash } from '@/hooks/use-dash'
import type { AuditFilter } from '@/interfaces/dash'
import SkeletonTable from '@/components/molecules/SkeletonTable'

const CHIPS: { key: AuditFilter; label: string }[] = [
  { key: 'semua', label: 'Semua' },
  { key: 'kontrak', label: 'Kontrak' },
  { key: 'laporan', label: 'Laporan warga' },
  { key: 'akun', label: 'Akun & lainnya' },
]

/* The audit trail: every important action, filterable. Access is checked by AuditSegelTemplate. */
export default function JejakAuditSection() {
  const { session } = useDash()
  const role = session.role.role
  const t = useAuditTrail(true)
  const { current, loaded, list } = t

  return (
    <>
    {/* filters above the card, the same way as Kontrak and Laporan warga */}
    <div className="grid gap-12">
      <SearchBox label="Cari aktivitas" placeholder="Cari nama, tindakan, atau kontrak" value={t.query} onChange={t.setQuery} className="max-w-none" />
      <div className="items-center flex flex-wrap gap-12 justify-between">
        <Chips items={CHIPS.map((c) => ({ ...c, count: t.count(c.key) }))} value={t.filter} onChange={t.setFilter} />
        {/* the two dates stay side by side; they shrink rather than stack */}
        <div className="flex gap-10 items-center min-w-0">
          <DateFilter label="Dari" value={t.from} max={t.to || undefined} onChange={t.setFrom} />
          <DateFilter label="Sampai" value={t.to} min={t.from || undefined} onChange={t.setTo} />
        </div>
      </div>
    </div>
    <Panel desc="Setiap tindakan penting tercatat otomatis dan tidak bisa dihapus dari dashboard.">
      {!current ? (
        <SkeletonTable label="Memuat jejak audit" cols={4} />
      ) : current.error && !loaded.length ? (
        <FormAlert>{current.error}</FormAlert>
      ) : list.length ? (
        <AuditTrailTable rows={list} withVillage={role === 'inspektorat'} />
      ) : (
        <Empty title={loaded.length ? 'Tidak ada aktivitas yang cocok.' : 'Belum ada aktivitas tercatat.'} text={!loaded.length && role === 'inspektorat' ? 'Aktivitas muncul untuk kontrak di wilayah Anda atau yang ditugaskan kepada Anda.' : undefined} />
      )}
      {current?.error && loaded.length > 0 && <FormAlert>{current.error}</FormAlert>}
      {current?.nextBefore && (
        <Btn variant="ghost" small onClick={t.more} disabled={current.loading}>
          {current.loading ? 'Memuat…' : 'Muat aktivitas lebih lama'}
        </Btn>
      )}
    </Panel>
    </>
  )
}
