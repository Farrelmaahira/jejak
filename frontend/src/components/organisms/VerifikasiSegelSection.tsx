'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useDash } from '@/hooks/use-dash'
import type { VerifyResult } from '@/interfaces/verify'
import type { ApiResult, SealItem } from '@/interfaces/api'
import { listSeals } from '@/lib/api/list-seals'
import { shortHash } from '@/lib/contracts/short-hash'
import VerifyDoc from '@/components/organisms/VerifyDoc'
import Panel from '@/components/molecules/Panel'
import Badge from '@/components/atoms/Badge'
import FormAlert from '@/components/atoms/FormAlert'
import { fmtDate } from '@/lib/dates/fmt-date'
import Empty from '@/components/molecules/Empty'
import SkeletonList from '@/components/molecules/SkeletonList'
import { contractHrefById } from '@/lib/dash/contract-href'

/* Checks an uploaded copy against the seals of the area, and lists those seals. Access is checked by AuditSegelTemplate. */
export default function VerifikasiSegelSection() {
  const { session } = useDash()
  const router = useRouter()
  const [checks, setChecks] = useState<VerifyResult[]>([])
  const [seals, setSeals] = useState<ApiResult<SealItem[]> | null>(null)

  useEffect(() => {
    let active = true
    listSeals().then((r) => active && setSeals(r))
    return () => {
      active = false
    }
  }, [])

  // the server records every matching check in seal_verifications; this list is only the current session
  const onResult = (r: VerifyResult) => setChecks((list) => [r, ...list].slice(0, 8))
  const sealed = seals?.ok ? seals.data : []

  return (
    <>
      <p className="text-[1.6rem] leading-[1.5] max-w-700 text-dim">Unggah salinan kontrak yang Anda terima. JEJAK menghitung SHA-256 di peramban dan mencocokkannya dengan segel kontrak di wilayah Anda.</p>
      <section className="[align-content:start] rounded-[2rem] grid gap-16 bg-ink text-white py-30 px-24 md:p-40 d-panel-ink">
        <VerifyDoc onOpen={(_, id) => router.push(contractHrefById(id, 'segel'))} onResult={onResult} />
      </section>
      <div className="items-start grid gap-20 lg:grid-cols-[repeat(2,minmax(0,1fr))] [&>*]:min-w-0">
        <Panel title="Pemeriksaan sesi ini" desc="Pemeriksaan yang cocok tercatat di server.">
          {checks.length ? (
            <ul className="grid list-none list-outside [&_li]:items-center [&_li]:border-t-[0.1rem] [&_li]:border-t-[#ececea] [&_li]:[border-top-style:solid] [&_li]:flex [&_li]:gap-14 [&_li]:justify-between [&_li]:py-12 [&_li]:px-0 [&_li:first-child]:border-t-0 [&_li:first-child]:[border-top-style:none] [&_li:first-child]:pt-0 [&_li>div]:grid [&_li>div]:gap-2 [&_li>div]:min-w-0 [&_strong]:font-[420] [&_small]:text-[1.3rem] [&_small]:text-dim [&_small]:overflow-hidden [&_small]:text-ellipsis [&_small]:whitespace-nowrap">
              {checks.map((x, i) => (
                <li key={i}>
                  <div>
                    <strong>{x.name}</strong>
                    <small>
                      <code>{shortHash(x.hash)}</code>
                    </small>
                  </div>
                  <Badge tone={x.match ? 'done' : 'red'}>{x.match ? `Asli: ${x.match.code} v${x.match.version}` : 'Tidak cocok'}</Badge>
                </li>
              ))}
            </ul>
          ) : (
            <Empty art="document-ready_o5d5" title="Belum ada dokumen yang diperiksa." text="Dokumen yang Anda periksa di sini akan tercatat dalam daftar ini." />
          )}
        </Panel>
        <Panel title="Kontrak tersegel" desc={seals?.ok ? `${sealed.length} segel di wilayah Anda` : undefined}>
          {!seals ? (
            <SkeletonList label="Memuat segel" />
          ) : !seals.ok ? (
            <FormAlert>{seals.error}</FormAlert>
          ) : sealed.length ? (
            <ul className="grid list-none list-outside [&_li]:items-center [&_li]:border-t-[0.1rem] [&_li]:border-t-[#ececea] [&_li]:[border-top-style:solid] [&_li]:flex [&_li]:gap-14 [&_li]:justify-between [&_li]:py-12 [&_li]:px-0 [&_li:first-child]:border-t-0 [&_li:first-child]:[border-top-style:none] [&_li:first-child]:pt-0 [&_li>div]:grid [&_li>div]:gap-2 [&_li>div]:min-w-0 [&_strong]:font-[420] [&_small]:text-[1.3rem] [&_small]:text-dim [&_small]:overflow-hidden [&_small]:text-ellipsis [&_small]:whitespace-nowrap">
              {sealed.map((x) => (
                <li key={x.sealId}>
                  <div>
                    <strong>{x.judul}</strong>
                    <small>
                      <code className="font-[inherit]!">{x.nomor}</code> {x.villageName}, v{x.nomorVersi}, {fmtDate(x.waktuSegel)}, {x.jumlahVerifikasi} kali diverifikasi
                    </small>
                  </div>
                  <code className="text-blue font-code text-[1.2rem]">{shortHash(x.sha256)}</code>
                </li>
              ))}
            </ul>
          ) : (
            <Empty title="Belum ada kontrak tersegel." text={session.role.role === 'inspektorat' ? 'Segel muncul bila desanya ada di wilayah Anda atau kontraknya ditugaskan kepada Anda.' : undefined} />
          )}
        </Panel>
      </div>
    </>
  )
}
