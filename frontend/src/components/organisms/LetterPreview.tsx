import Meterai from '@/components/atoms/Meterai'
import SignBlock from '@/components/molecules/SignBlock'
import type { Clause } from '@/interfaces/drafting'
import type { ContractSignatures } from '@/interfaces/db'
import { fmtDate } from '@/lib/dates/fmt-date'
import { SITE_TAGLINE } from '@/data/site'

export interface LetterPreviewProps {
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
}

/* The contract as a letter, with the handwritten signatures and the e-meterai where they will sit once applied. */
export default function LetterPreview({ title, code, village, head, second, date, clauses, signatures, hash, paper }: LetterPreviewProps) {
  const firstName = head ?? `Kepala ${village}`
  const emptyText = hash ? 'Ditandatangani secara elektronik' : 'Belum ditandatangani'
  return (
    <article
      className={
        paper
          ? 'bg-white text-ink grid content-start gap-20 shrink-0 w-[210mm] min-h-[297mm] p-[20mm] [box-shadow:0_0.4rem_2rem_rgba(15,15,23,0.15)] print:w-auto print:min-h-0 print:p-0 print:[box-shadow:none]'
          : 'bg-white border-[0.15rem] border-line border-solid rounded-[1.2rem] text-ink grid gap-20 max-w-780 p-24 md:p-40 w-full'
      }
      aria-label={`Pratinjau surat ${title}`}>
      <header className="border-b-[0.2rem] border-b-ink border-solid grid gap-2 pb-14 text-center">
        <p className="text-[1.3rem] tracking-[0.08em] uppercase">Pemerintah {village}</p>
        <small className="text-[1.1rem] text-dim uppercase">JEJAK: {SITE_TAGLINE}</small>
      </header>

      <div className="grid gap-4 text-center">
        <h3 className="text-[2rem] font-[500] tracking-[0.02em] uppercase">{title}</h3>
        <p className="text-[1.3rem] text-dim">{code ? `Nomor ${code}` : 'Nomor diberikan setelah disimpan'}</p>
      </div>

      <p className="text-[1.4rem] leading-[1.6]">
        {date ? `Pada ${fmtDate(date)}, yang` : 'Yang'} bertanda tangan di bawah ini: <strong>{firstName}</strong>{head && `, Kepala ${village}`}, selanjutnya disebut Pihak Pertama, dan <strong>{second}</strong>, selanjutnya disebut Pihak Kedua, sepakat menetapkan pasal-pasal berikut.
      </p>

      <ol className="grid gap-14 list-none">
        {clauses.map((c, i) => (
          <li key={c.title} className="grid gap-4">
            <h4 className="text-[1.4rem] font-[500]">
              Pasal {i + 1}. {c.title}
            </h4>
            <p className="text-[1.35rem] leading-[1.6]">{c.text}</p>
          </li>
        ))}
      </ol>

      <div className={`gap-24 grid pt-10 break-inside-avoid ${paper ? 'grid-cols-2' : 'md:grid-cols-2'}`}>
        <SignBlock role="Pihak Pertama, Kepala Desa" name={firstName} signature={signatures.desa} emptyText={emptyText} fallback="a">
          <div className="absolute bottom-8 right-0 [transform:scale(0.8)] origin-bottom-right">
            {signatures.meterai ? (
              <Meterai serial={signatures.meterai.serial} />
            ) : (
              !hash && <span className="border-[0.1rem] border-dashed border-line rounded-[0.6rem] text-[1rem] text-dim block px-8 py-10 text-center uppercase">Tempat e-meterai</span>
            )}
          </div>
        </SignBlock>
        <SignBlock role="Pihak Kedua" name={second} signature={signatures.pihak} emptyText={emptyText} fallback="b" />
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
