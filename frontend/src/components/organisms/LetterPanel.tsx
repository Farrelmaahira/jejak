'use client'

import { useState } from 'react'
import Btn from '@/components/atoms/Btn'
import DocumentDialog from '@/components/molecules/DocumentDialog'
import Panel from '@/components/molecules/Panel'
import SummaryList from '@/components/molecules/SummaryList'
import LetterPreview from '@/components/organisms/LetterPreviewLazy'
import { villageHeads } from '@/data/master'
import type { DContract } from '@/interfaces/db'
import { downloadVersion } from '@/lib/dash/download-version'
import { fmtDate } from '@/lib/dates/fmt-date'
import { latestVersion } from '@/lib/db/latest-version'
import { shownCode } from '@/lib/db/shown-code'
import { counterpartyById } from '@/lib/master/counterparty-by-id'
import { villageById } from '@/lib/master/village-by-id'

interface LetterPanelProps {
  c: DContract
}

/* The agreed or signed contract as one short card (it stands in for the long clause list once nothing can change); the letter itself (A4, with signatures and e-meterai) opens in a dialog to read, print or download */
export default function LetterPanel({ c }: LetterPanelProps) {
  const [open, setOpen] = useState(false)
  const ver = latestVersion(c)
  const signedAt = c.signatures.pihak?.at ?? c.signatures.desa?.at
  return (
    <Panel
      title="Dokumen kontrak"
      desc={signedAt ? 'Isi final yang sudah ditandatangani.' : 'Isi yang disetujui kedua pihak. Baca dulu sebelum menandatangani.'}
      action={
        <div className="items-center flex flex-wrap gap-10">
          <Btn small icon="eye" onClick={() => setOpen(true)}>Lihat dokumen</Btn>
          <Btn small variant="ghost" icon="doc" onClick={() => downloadVersion(c, ver)}>Unduh</Btn>
        </div>
      }
    >
      <SummaryList rows={[['Nomor', shownCode(c)], ['Isi', `${ver.clauses.length} pasal`], ['Ditandatangani', signedAt ? fmtDate(signedAt) : 'Belum']]} />
      {open && (
        <DocumentDialog
          title={`Dokumen ${shownCode(c)}`}
          onClose={() => setOpen(false)}
          actions={<Btn small icon="doc" onClick={() => window.print()}>Cetak / simpan PDF</Btn>}
        >
          <LetterPreview
            title={c.title}
            code={shownCode(c)}
            village={villageById(c.villageId)?.name ?? ''}
            head={villageHeads[c.villageId] ?? '-'}
            second={counterpartyById(c.counterpartyId)?.name ?? 'Pihak kedua'}
            date={c.createdAt}
            clauses={ver.clauses}
            signatures={c.signatures}
            paper
          />
        </DocumentDialog>
      )}
    </Panel>
  )
}
