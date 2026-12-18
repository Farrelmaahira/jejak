import type { SyntheticEvent } from 'react'
import Meterai from '@/components/atoms/Meterai'
import SignBlock from '@/components/molecules/SignBlock'
import type { Clause, Kop, Perataan } from '@/interfaces/drafting'
import type { ContractSignatures } from '@/interfaces/db'
import { openingDate } from '@/lib/dates/opening-date'
import { boldRuns, clauseParts } from '@/lib/letter/clause-parts'
import { defaultKop } from '@/lib/letter/kop'
import { safeImageSrc } from '@/lib/files/upload-file'
import { partyRows, positionOf, type LetterParty } from '@/lib/letter/party-rows'

export interface LetterPreviewProps {
  /* the work package, e.g. "Pengadaan batu bata 40 ton" */
  title: string
  /* Absent while the contract is still being created */
  code?: string
  village: string
  /* Name of the Kepala Desa, who signs for the first party; absent on the public registry */
  head?: string
  second: string
  /* ISO date the letter is dated; absent on the public registry */
  date?: string
  clauses: Pick<Clause, 'title' | 'text'>[]
  signatures: ContractSignatures
  /* SHA-256 seal of a sealed contract: shown in the footer, and the slots read as signed even without the drawings */
  hash?: string
  /* Lay the letter out as an A4 sheet (210 x 297 mm, 20 mm margins), the same on screen and on paper */
  paper?: boolean
  /* the letterhead kept with the contract version; without it, one from the village name */
  kop?: Kop
  /* "PENGADAAN BARANG/JASA", "HIBAH" ... after "SURAT PERJANJIAN" */
  kind?: string
  /* the second party's details for the party list; without them only the name */
  party?: LetterParty
  align?: Perataan
}

const rich = (s: string) => boldRuns(s).map((r, i) => (r.bold ? <strong key={i} className="font-[600]">{r.text}</strong> : r.text))

/* The contract as a village agreement letter (Surat Perjanjian): letterhead, title and number, the opening with the day and date,
   the two parties, the clauses, the closing, and the signatures with the e-meterai. One layout for the wizard, the dialog, print and the sealed document. */
// a logo that fails to load disappears instead of showing a broken image; its column stays so the text stays centred
const hideImg = (e: SyntheticEvent<HTMLImageElement>) => { e.currentTarget.style.visibility = 'hidden' }

const alignClass: Record<Perataan, string> = { justify: 'text-justify', left: 'text-left', center: 'text-center', right: 'text-right' }

export default function LetterPreview({ title, code, village, head, second, date, clauses, signatures, hash, paper, kop, kind, party, align = 'justify' }: LetterPreviewProps) {
  const k = kop ?? defaultKop('', village)
  const firstName = head ?? `Kepala Desa ${k.desa}`
  const p: LetterParty = party ?? { name: second }
  const emptyText = hash ? 'Ditandatangani secara elektronik' : 'Belum ditandatangani'
  const body = `text-[1.35rem] leading-[1.65] whitespace-pre-line ${alignClass[align]}`
  const d = date ? openingDate(date) : null
  return (
    <article
      className={
        paper
          ? 'bg-white text-ink grid content-start gap-18 shrink-0 w-[210mm] min-h-[297mm] p-[20mm] [box-shadow:0_0.4rem_2rem_rgba(15,15,23,0.15)] print:w-auto print:min-h-0 print:p-0 print:[box-shadow:none]'
          : 'bg-white border-[0.15rem] border-line border-solid rounded-[1.2rem] text-ink grid gap-18 max-w-780 p-24 md:p-40 w-full'
      }
      aria-label={`Pratinjau surat ${title}`}>
      <header className="items-center border-b-[0.5rem] border-b-ink border-double grid grid-cols-[6.4rem_1fr_6.4rem] gap-12 pb-10 text-center uppercase">
        {/* regency logo left, province logo right, same size; an empty side keeps its column so the text stays centred */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {safeImageSrc(k.logo) ? <img src={safeImageSrc(k.logo)} alt={`Logo Kabupaten ${k.kabupaten}`} className="h-64 object-contain w-64" onError={hideImg} /> : <span />}
        <div className="grid gap-1 font-[600] text-[1.45rem] leading-[1.3]">
          {k.kabupaten && <p>Pemerintah Kabupaten {k.kabupaten}</p>}
          {k.kecamatan && <p>Kecamatan {k.kecamatan}</p>}
          <p className="text-[1.7rem]">Desa {k.desa}</p>
          {(k.alamat || k.kontak) && <small className="font-[400] normal-case text-[1.15rem]">{[k.alamat, k.kontak].filter(Boolean).join(', ')}</small>}
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {safeImageSrc(k.logoProvinsi) ? <img src={safeImageSrc(k.logoProvinsi)} alt="Logo provinsi" className="h-64 justify-self-end object-contain w-64" onError={hideImg} /> : <span />}
      </header>

      <div className="grid gap-2 text-center text-[1.35rem]">
        <h3 className="text-[1.6rem] font-[600] underline underline-offset-4 uppercase">Surat Perjanjian {kind}</h3>
        <p>Nomor: {code ?? '(diberikan setelah disimpan)'}</p>
        <p>Paket Pekerjaan: {title}</p>
      </div>

      <p className={body}>
        {d ? `Pada hari ini ${d.hari} tanggal ${d.tanggal} bulan ${d.bulan} tahun ${d.tahun}, bertempat di Kantor Desa ${k.desa}, kami` : 'Kami'} yang bertanda tangan di bawah ini:
      </p>
      <ol className="grid gap-10 list-none text-[1.35rem] leading-[1.6]">
        {partyRows(k, firstName, p).map((x, i) => (
          <li key={x.as} className="grid grid-cols-[2.4rem_1fr]">
            <span>{i + 1}.</span>
            <div className="grid gap-2">
              <dl className="grid">
                {x.rows.map(([label, value]) => (
                  <div key={label} className="grid grid-cols-[10rem_1fr]">
                    <dt>{label}</dt>
                    <dd className="grid grid-cols-[1.4rem_1fr]"><span aria-hidden="true">:</span>{value}</dd>
                  </div>
                ))}
              </dl>
              <p>selanjutnya disebut <strong className="font-[600]">{x.as}</strong>.</p>
            </div>
          </li>
        ))}
      </ol>
      <p className={body}>Kedua belah pihak sepakat mengadakan perjanjian dengan ketentuan sebagai berikut:</p>

      <ol className="grid gap-16 list-none">
        {clauses.map((c, i) => {
          const parts = clauseParts(c.text)
          return (
            <li key={`${i}-${c.title}`} className="grid gap-6">
              <h4 className="grid font-[600] text-[1.4rem] text-center">
                <span>Pasal {i + 1}</span>
                <span className="uppercase">{c.title}</span>
              </h4>
              {parts.lead && <p className={body}>{rich(parts.lead)}</p>}
              {parts.items.length > 0 && (
                <ol className="grid gap-4 list-none">
                  {parts.items.map((t, j) => (
                    <li key={j} className="grid grid-cols-[2.4rem_1fr]">
                      <span className="text-[1.35rem] leading-[1.65]">{j + 1}.</span>
                      <span className={body}>{rich(t)}</span>
                    </li>
                  ))}
                </ol>
              )}
            </li>
          )
        })}
      </ol>
      <p className={body}>Demikian Surat Perjanjian ini dibuat dalam rangkap 2 (dua), masing-masing bermeterai cukup dan mempunyai kekuatan hukum yang sama.</p>

      <div className={`gap-24 grid pt-10 break-inside-avoid ${paper ? 'grid-cols-2' : 'md:grid-cols-2'}`}>
        <SignBlock role="Pihak Kedua" name={p.contact || second} position={`${positionOf(p.type)} ${p.name}`} signature={signatures.pihak} emptyText={emptyText} fallback="b" />
        <SignBlock role="Pihak Pertama" name={firstName} position={`Kepala Desa ${k.desa}`} signature={signatures.desa} emptyText={emptyText} fallback="a">
          <div className="absolute bottom-8 left-0 [transform:scale(0.8)] origin-bottom-left">
            {signatures.meterai ? (
              <Meterai serial={signatures.meterai.serial} />
            ) : (
              !hash && <span className="border-[0.1rem] border-dashed border-line rounded-[0.6rem] text-[1rem] text-dim block px-8 py-10 text-center uppercase">Tempat e-meterai</span>
            )}
          </div>
        </SignBlock>
      </div>

      {hash && (
        <footer className="border-t-[0.1rem] border-t-line border-solid grid gap-4 pt-14 text-[1.15rem] text-dim">
          <p>Disegel JEJAK. Sidik digital SHA-256 dokumen ini:</p>
          <code className="font-code break-all text-ink">{hash}</code>
        </footer>
      )}
    </article>
  )
}
