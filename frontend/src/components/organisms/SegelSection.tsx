'use client'

import { useEffect, useState } from 'react'
import { signedOrLater } from '@/lib/dash/signed-or-later'
import { latestVersion } from '@/lib/db/latest-version'
import { sha256 } from '@/lib/contracts/sha256'
import { sealedText } from '@/lib/db/canonical-text'
import { sealContract } from '@/lib/db/seal-contract'
import { downloadTxt } from '@/lib/dash/download-txt'
import Panel from '@/components/molecules/Panel'
import Btn from '@/components/atoms/Btn'
import Icon from '@/components/atoms/Icon'
import Locked from '@/components/atoms/Locked'
import Hint from '@/components/atoms/Hint'
import HashCode from '@/components/atoms/HashCode'
import SealChain from '@/components/molecules/SealChain'
import type { DContract } from '@/interfaces/db'
import type { Session } from '@/interfaces/auth'

interface SegelSectionProps {
  c: DContract
  session: Session
}

export default function SegelSection({ c, session }: SegelSectionProps) {
  const [current, setCurrent] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const last = c.seals[c.seals.length - 1]
  const isDesa = session.role.role === 'perangkat_desa'
  // server contracts are sealed by the server at the last signature
  const canSeal = !c.apiId && isDesa && signedOrLater(c.status) && (!last || last.versionNo < latestVersion(c).no)
  const text = last ? sealedText(c) : undefined
  const newer = Boolean(c.apiId && last && latestVersion(c).no > last.versionNo)

  useEffect(() => {
    if (text === undefined) return
    let alive = true
    void sha256(text).then((h) => alive && setCurrent(h))
    return () => {
      alive = false
    }
  }, [text])

  const seal = async () => {
    setBusy(true)
    await sealContract(c.code)
    setBusy(false)
  }
  const download = () => {
    // The file holds exactly the sealed text, byte for byte, so "Verifikasi Segel" can match its hash
    if (text !== undefined) downloadTxt(`${c.code}-tersegel-simulasi-pdf.txt`, text)
  }
  // null: still hashing; undefined: the sealed text is not available to check (no claim either way)
  const intact = text === undefined ? undefined : last && current ? last.hash === current : null

  return (
    <div className="grid gap-20 [&>*]:min-w-0">
      <Panel
        title="Segel dokumen"
        desc="Segel adalah sidik jari SHA-256 dari teks resmi versi terakhir. Bila satu huruf berubah, sidik jarinya berubah."
        action={
          last && text !== undefined && (
            <Btn small variant="ghost" icon="doc" onClick={download}>
              Unduh tersegel (simulasi PDF)
            </Btn>
          )
        }
      >
        {last ? (
          <div className={`items-start rounded-[1.4rem] grid gap-12 grid-cols-[auto_minmax(0,1fr)] py-14 px-16 [&_strong]:font-[420] [&.is-ok]:bg-blue [&.is-ok]:text-white [&.is-bad]:bg-red! [&.is-bad]:text-white! d-integrity ${intact === false ? 'is-bad' : intact ? '[.d-checks_li&]:text-blue is-ok' : 'bg-soft'}`}>
            <Icon name={intact === false ? 'alert' : 'shield'} />
            <div>
              <strong>{intact === undefined ? 'Teks yang disegel belum tersedia untuk diperiksa.' : intact === null ? 'Memeriksa…' : intact ? 'Dokumen utuh. Isi sama dengan saat disegel.' : 'Isi dokumen berbeda dari segel terakhir.'}</strong>
              <HashCode>{last.hash || 'menghitung…'}</HashCode>
            </div>
          </div>
        ) : (
          <p className="text-[1.4rem] leading-[1.5] text-dim [.d-sign_li_&]:[background:none] [.d-sign_li_&]:text-[1.3rem] [.d-sign_li_&]:p-0">{signedOrLater(c.status) ? 'Kontrak sudah ditandatangani dan siap disegel.' : 'Segel tersedia setelah semua tanda tangan lengkap.'}</p>
        )}
        {newer && <Hint>Ada versi lebih baru setelah segel. Segel berlaku untuk versi {last!.versionNo}.</Hint>}
        {canSeal && (
          <Btn icon="shield" onClick={seal} disabled={busy}>
            {busy ? 'Menghitung SHA-256…' : last ? `Segel versi ${latestVersion(c).no}` : 'Segel dokumen'}
          </Btn>
        )}
        {!isDesa && !last && <Locked text="Penyegelan dilakukan oleh perangkat desa." />}
      </Panel>
      {c.seals.length > 0 && (
        <Panel title="Rantai segel" desc="Setiap segel menyimpan hash segel sebelumnya, sehingga urutan tidak bisa diubah diam-diam.">
          <SealChain seals={c.seals} />
        </Panel>
      )}
    </div>
  )
}
