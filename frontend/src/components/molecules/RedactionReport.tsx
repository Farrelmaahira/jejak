import Btn from '@/components/atoms/Btn'
import type { Publication } from '@/interfaces/api'

interface RedactionReportProps {
  /* the server's answer to publishing; after a reload it is gone (no endpoint returns it), so the filter line is left out */
  published?: Publication | null
  /* opens the public, filtered document */
  onView: () => void
}

/* What the privacy filter removed from the text shown to citizens, and a button to read that public document */
export default function RedactionReport({ published, onView }: RedactionReportProps) {
  return (
    <div className="grid gap-12 justify-items-start text-[1.4rem] leading-[1.5]" role="status">
      {published && (
        <p>
          {published.redactedKinds?.length
            ? `Data pribadi yang disaring sebelum tampil: ${published.redactedKinds.map((k) => k.replace(/_/g, ' ')).join(', ')}.`
            : 'Tidak ada data pribadi yang perlu disaring.'}
        </p>
      )}
      <Btn small variant="ghost" icon="doc" onClick={onView}>
        Lihat dokumen
      </Btn>
    </div>
  )
}
