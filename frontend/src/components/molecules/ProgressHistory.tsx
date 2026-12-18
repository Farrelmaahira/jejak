import Hint from '@/components/atoms/Hint'
import BigProgress from '@/components/molecules/BigProgress'
import type { ProgressEntry } from '@/interfaces/db'
import { fmtDateTime } from '@/lib/dates/fmt-date-time'
import { useState } from 'react'
import Icon from '@/components/atoms/Icon'
import DocumentDialog from '@/components/molecules/DocumentDialog'
import { useEvidence } from '@/hooks/use-evidence'
import type { ProgressEvidence } from '@/interfaces/api'

interface ProgressHistoryProps {
  last: number
  entries: ProgressEntry[]
}

/* Current progress as a big number and bar, with every report below it, newest first */
export default function ProgressHistory({ last, entries }: ProgressHistoryProps) {
  return (
    <>
      <BigProgress label="Progres saat ini" value={`${last}%`} percent={last} />
      {entries.length ? (
        <ol className="grid gap-12 list-none list-outside [&_li]:[align-items:start] [&_li]:grid [&_li]:gap-14 [&_li]:grid-cols-[6.4rem_minmax(0,1fr)] [&.is-status]:gap-x-14 [&.is-status]:grid-cols-[max-content_minmax(0,1fr)] [&.is-status_li]:[grid-column:1_/_-1] [&.is-status_li]:grid-cols-[subgrid] [&_li>strong]:text-blue [&_li>strong]:text-[2rem] [&_li>strong]:font-[350] [&_p]:text-[1.45rem] [&_p]:leading-[1.45] [&_small]:text-[1.25rem]! [&_small]:text-dim d-timeline">
          {[...entries].reverse().map((p) => (
            <li key={p.id}>
              <strong>{p.percent}%</strong>
              <div>
                <p>{p.note}</p>
                <small>
                  {p.by}, {fmtDateTime(p.at)}{p.bukti ? '' : `, ${p.photos} foto`}
                </small>
                {/* the evidence itself: pictures loaded with the token, PDFs to download, pasted links */}
                {p.bukti && p.bukti.length > 0 && <EvidenceStrip list={p.bukti} label="Bukti" />}
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <Hint>Belum ada laporan progres.</Hint>
      )}
    </>
  )
}

const TILE = 'bg-soft h-72 rounded-[0.8rem] w-72'

/* Evidence as thumbnails (click to enlarge), PDFs to download and pasted links. Used for progress and for citizen reports. */
export function EvidenceStrip({ list, label = 'Foto bukti' }: { list: ProgressEvidence[]; label?: string }) {
  const view = useEvidence(list)
  const [big, setBig] = useState<{ src: string; alt: string } | null>(null)
  const [broken, setBroken] = useState<number[]>([])
  return (
    <div className="flex flex-wrap items-start gap-8 mt-6 [&_.ev-link]:text-blue [&_.ev-link]:underline [&_.ev-link]:text-[1.3rem]">
      {list.map((e, i) => {
        const v = view(e)
        const alt = `${label} ${i + 1}`
        if (v.kind === 'image') {
          // refused (403/404) or not a picture after all: a quiet tile instead of a broken image
          if (v.denied || broken.includes(e.fileId))
            return (
              <span key={e.fileId} className={`${TILE} grid place-items-center content-center gap-4 p-6 text-center text-[1.05rem] leading-[1.2] text-dim`}>
                <Icon name="image" />
                Foto tidak dapat dimuat
              </span>
            )
          if (!v.src) return <span key={e.fileId} className={`${TILE} animate-pulse`} role="img" aria-label={`Memuat ${alt}`} />
          const src = v.src
          return (
            <button key={e.fileId} type="button" className="p-0 border-0 rounded-[0.8rem] overflow-hidden cursor-zoom-in [transition:box-shadow_0.2s] hover:[box-shadow:0.3rem_0.3rem_0_var(--color-ink)] focus-visible:[outline:0.2rem_solid_var(--color-blue)]" onClick={() => setBig({ src, alt })} aria-label={`Perbesar ${alt}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt={alt} className={`${TILE} object-cover block`} onError={() => setBroken((b) => [...b, e.fileId])} />
            </button>
          )
        }
        if (v.kind === 'pdf') return <button key={e.fileId} type="button" className="ev-link bg-transparent border-0 p-0" onClick={v.download}>Unduh {alt.toLowerCase()} (PDF)</button>
        if (v.kind === 'link') return <a key={e.fileId} className="ev-link" href={v.src} target="_blank" rel="noopener noreferrer">Tautan {alt.toLowerCase()}</a>
        return null
      })}
      {big && (
        <DocumentDialog title={big.alt} onClose={() => setBig(null)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={big.src} alt={big.alt} className="block max-w-full max-h-[75svh] object-contain rounded-[1.2rem] bg-white" />
        </DocumentDialog>
      )}
    </div>
  )
}
