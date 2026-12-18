'use client'

import { useInspHome } from '@/hooks/use-insp-home'
import PageHead from '@/components/molecules/PageHead'
import { wilayahLabel } from '@/lib/auth/wilayah-label'
import { greeting } from '@/lib/dash/greeting'
import Stat from '@/components/molecules/Stat'
import StatGrid from '@/components/molecules/StatGrid'
import Panel from '@/components/molecules/Panel'
import Link from 'next/link'
import { villageById } from '@/lib/master/village-by-id'
import Badge from '@/components/atoms/Badge'
import Empty from '@/components/molecules/Empty'
import FormAlert from '@/components/atoms/FormAlert'
import { rpShort } from '@/lib/dash/rp-short'
import { valueOf } from '@/lib/db/value-of'
import { isLate } from '@/lib/db/is-late'
import { shownCode } from '@/lib/db/shown-code'
import { contractHref } from '@/lib/dash/contract-href'

export default function InspHome() {
  const { session, role: r, contracts, villageRows, openEsc, risky } = useInspHome()

  // an older server sends no regions at login: say so instead of showing an empty home
  if (!r.regionId)
    return (
      <>
        <PageHead label="Beranda, Inspektorat" title={`${greeting()}, ${session.name.split(' ')[0]}.`} />
        <FormAlert>Wilayah kerja akun ini belum terbaca dari server. Keluar lalu masuk lagi. Kalau pesan ini masih muncul, hubungi admin daerah agar wilayah Anda diatur.</FormAlert>
      </>
    )

  return (
    <>
      <PageHead label={`Beranda, Inspektorat ${wilayahLabel(r)}`} title={`${greeting()}, ${session.name.split(' ')[0]}.`} desc="Pantau risiko kontrak lintas desa dan tindak lanjuti laporan yang diteruskan BPD." />
      <StatGrid cols={4}>
        <Stat label="Desa dipantau" value={villageRows.length} icon="map" />
        <Stat label="Kontrak diawasi" value={contracts.length} icon="eye" to="/dashboard/kontrak" />
        <Stat label="Laporan eskalasi terbuka" value={openEsc.length} icon="flag" tone={openEsc.length ? 'red' : 'blue'} to="/dashboard/laporan" />
        <Stat label="Kontrak risiko tinggi" value={risky.filter((x) => x.score >= 3).length} icon="alert" tone="ink" />
      </StatGrid>
      <div className="items-start grid gap-20 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] [&>*]:min-w-0">
        <Panel title="Kontrak dengan risiko tertinggi" desc="Skor dari keterlambatan, laporan terbuka, selisih termin dan progres, serta jumlah versi.">
          {risky.length ? (
            <ul className="grid gap-6 list-none list-outside [&_a]:items-start [&_a]:border-[0.15rem] [&_a]:border-[#ececea] [&_a]:border-solid [&_a]:rounded-[1.4rem] [&_a]:grid [&_a]:gap-14 [&_a]:grid-cols-[auto_minmax(0,1fr)] [&_a]:py-12 [&_a]:px-14 [&_a]:[transition:border-color_0.2s,_box-shadow_0.2s] [&_a:hover]:border-ink [&_a:hover]:[box-shadow:0.3rem_0.3rem_0_var(--color-ink)]">
              {risky.slice(0, 5).map(({ c, score, reasons }) => (
                <li key={c.code}>
                  <Link href={contractHref(c)}>
                    <span className={`items-center bg-gray rounded-[1rem] text-white flex text-[2rem] font-[400] h-44 justify-center w-44 [&.is-mid]:bg-ink [&.is-high]:bg-red! ${score >= 5 ? 'is-high' : score >= 3 ? 'is-mid' : ''}`}>{score}</span>
                    <span className="grid gap-3 [&_strong]:font-[420] [&_small]:text-[1.25rem] [&_small]:text-dim">
                      <strong>{c.title}</strong>
                      <small>
                        <code className="font-[inherit]!">{shownCode(c)}</code> {villageById(c.villageId)?.name}
                      </small>
                      <span className="flex flex-wrap gap-4 mt-4">
                        {reasons.length ? reasons.map((t) => <Badge key={t} tone="outline">{t}</Badge>) : <Badge tone="done">Tidak ada catatan</Badge>}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <Empty title="Belum ada kontrak di wilayah ini." />
          )}
        </Panel>
        <Panel title={`Desa di ${wilayahLabel(r)}`}>
          {villageRows.length ? (
          <ul className="grid gap-10 list-none list-outside [&_li]:bg-soft [&_li]:rounded-[1.4rem] [&_li]:grid [&_li]:gap-12 [&_li]:p-14 [&_li>div]:grid [&_li>div]:gap-2 [&_strong]:text-[1.7rem] [&_strong]:font-[420] [&_small]:text-[1.25rem]! [&_small]:text-dim [&_dl]:grid! [&_dl]:gap-8! [&_dl]:grid-cols-[repeat(4,minmax(0,1fr))] [&_dt]:text-[1.15rem]! [&_dt]:text-dim! [&_dd]:text-[1.7rem]!">
            {villageRows.map(({ v, contracts: vc, openReports }) => {
              return (
                <li key={v.id}>
                  <div>
                    <strong>{v.name}</strong>
                    <small>
                      {v.district}, kode {v.code}
                    </small>
                  </div>
                  <dl>
                    <div>
                      <dt>Kontrak</dt>
                      <dd>{vc.length}</dd>
                    </div>
                    <div>
                      <dt>Nilai</dt>
                      <dd>{rpShort(vc.reduce((s, c) => s + valueOf(c), 0))}</dd>
                    </div>
                    <div>
                      <dt>Laporan</dt>
                      <dd className={openReports ? '[.app_&]:text-red [.app_em&]:text-[1.2rem] [.app_em&]:not-italic' : ''}>{openReports}</dd>
                    </div>
                    <div>
                      <dt>Terlambat</dt>
                      <dd className={vc.some(isLate) ? '[.app_&]:text-red [.app_em&]:text-[1.2rem] [.app_em&]:not-italic' : ''}>{vc.filter(isLate).length}</dd>
                    </div>
                  </dl>
                </li>
              )
            })}
          </ul>
          ) : (
            <Empty title="Daftar desa wilayah ini belum tersedia." />
          )}
        </Panel>
      </div>
    </>
  )
}
