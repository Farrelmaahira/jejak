import Hint from '@/components/atoms/Hint'
import BigProgress from '@/components/molecules/BigProgress'
import type { ProgressEntry } from '@/interfaces/db'
import { fmtDateTime } from '@/lib/dates/fmt-date-time'
import { useEvidence } from '@/hooks/use-evidence'

interface ProgressHistoryProps {
  last: number
  entries: ProgressEntry[]
}

/* Current progress as a big number and bar, with every report below it, newest first */
export default function ProgressHistory({ last, entries }: ProgressHistoryProps) {
  const view = useEvidence(entries.flatMap((p) => p.bukti ?? []))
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
                {p.bukti && p.bukti.length > 0 && (
                  <div className="flex flex-wrap gap-8 mt-6 [&_a]:text-blue [&_a]:underline [&_button]:text-blue [&_button]:underline [&_button]:text-[1.3rem] [&_a]:text-[1.3rem]">
                    {p.bukti.map((e, i) => {
                      const v = view(e)
                      if (v.kind === 'image' && v.denied) return null
                      if (v.kind === 'image')
                        return v.src ? (
                          <a key={e.fileId} href={v.src} target="_blank" rel="noopener">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={v.src} alt={`Bukti ${i + 1}`} className="bg-soft h-72 object-cover rounded-[0.8rem] w-72" />
                          </a>
                        ) : (
                          <span key={e.fileId} className="bg-soft h-72 rounded-[0.8rem] w-72" aria-label="Memuat foto bukti" />
                        )
                      if (v.kind === 'pdf') return <button key={e.fileId} type="button" onClick={v.download}>Unduh bukti {i + 1} (PDF)</button>
                      if (v.kind === 'link') return <a key={e.fileId} href={v.src} target="_blank" rel="noopener noreferrer">Tautan bukti {i + 1}</a>
                      return null
                    })}
                    {/* once per report, not per picture */}
                    {p.bukti.some((e) => view(e).denied) && <small>Foto bukti hanya dapat dilihat oleh pihak kontrak.</small>}
                  </div>
                )}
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
