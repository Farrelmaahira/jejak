import PageHead from '@/components/molecules/PageHead'
import Stat from '@/components/molecules/Stat'
import StatGrid from '@/components/molecules/StatGrid'
import { formatRp } from '@/lib/contracts/format-rp'
import { daysUntil } from '@/lib/dates/days-until'
import Panel from '@/components/molecules/Panel'
import Link from 'next/link'
import { fmtDate } from '@/lib/dates/fmt-date'
import Badge from '@/components/atoms/Badge'
import DataTable from '@/components/molecules/DataTable'
import Empty from '@/components/molecules/Empty'
import NumCell from '@/components/molecules/NumCell'
import type { TerminListItem } from '@/interfaces/api'
import { contractHrefById } from '@/lib/dash/contract-href'

interface PihakTerminProps {
  rows: TerminListItem[]
}

export default function PihakTermin({ rows: list }: PihakTerminProps) {
  const rows = list.flatMap((c) => (c.terms ?? []).map((t) => ({ c, t })))
  const paid = rows.filter((x) => x.t.status === 'dibayar')
  const pending = rows.filter((x) => x.t.status !== 'dibayar')
  return (
    <>
      <PageHead label="Termin" title="Termin pembayaran" desc="Jadwal pembayaran dari desa untuk kontrak yang sedang berjalan. Pembayaran ditandai oleh desa." />
      <StatGrid cols={3}>
        <Stat label="Sudah diterima" value={formatRp(paid.reduce((s, x) => s + (x.t.realisasiNominal ?? x.t.nominal), 0))} icon="check" />
        <Stat label="Belum dibayar" value={formatRp(pending.reduce((s, x) => s + x.t.nominal, 0))} icon="clock" tone="ink" />
        <Stat label="Lewat jatuh tempo" value={pending.filter((x) => daysUntil(x.t.jatuhTempo) < 0).length} icon="alert" tone={pending.some((x) => daysUntil(x.t.jatuhTempo) < 0) ? 'red' : 'blue'} />
      </StatGrid>
      <Panel>
        {rows.length ? (
          <DataTable columns={['Kontrak', 'Termin', { label: 'Jumlah', numeric: true }, 'Rencana', 'Status']}>
            {rows.map(({ c, t }) => {
              // terlambat is computed here from jatuhTempo; the server never sets it
              const late = t.status !== 'dibayar' && daysUntil(t.jatuhTempo) < 0
              return (
                <tr key={t.id}>
                  <td>
                    <Link className="grid gap-2 min-w-220 [&_code]:text-[1.2rem] [&_code]:text-dim [&_strong]:font-[420] [&_strong]:[transition:color_0.2s] [&:hover_strong]:text-blue [&_small]:text-[1.25rem]! [&_small]:text-dim! max-md:min-w-0 d-row-link" href={contractHrefById(c.contractId, 'termin')}>
                      <code className="font-[inherit]!">{c.nomor}</code>
                      <strong>{c.judul}</strong>
                    </Link>
                  </td>
                  <td data-label="Termin">
                    Termin {t.urutan} ({t.persen}%)
                  </td>
                  <NumCell label="Jumlah">{formatRp(t.nominal)}</NumCell>
                  <td className={late ? '[.app_&]:text-red [.app_em&]:text-[1.2rem] [.app_em&]:not-italic' : ''} data-label="Rencana">{fmtDate(t.jatuhTempo)}</td>
                  <td data-label="Status">{t.status === 'dibayar' ? <Badge tone="done">Dibayar {fmtDate(t.tanggalRealisasi ?? undefined)}</Badge> : <Badge tone={late ? 'red' : 'muted'}>{late ? 'Lewat jatuh tempo' : t.status === 'jatuh_tempo' ? 'Diajukan' : 'Menunggu'}</Badge>}</td>
                </tr>
              )
            })}
          </DataTable>
        ) : (
          <Empty title="Belum ada termin." text="Termin muncul setelah kontrak ditandatangani." />
        )}
      </Panel>
    </>
  )
}
