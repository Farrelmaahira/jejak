'use client'

import { useState } from 'react'
import Btn from '@/components/atoms/Btn'
import Callout from '@/components/atoms/Callout'
import FormAlert from '@/components/atoms/FormAlert'
import ConfirmDialog from '@/components/molecules/ConfirmDialog'
import Panel from '@/components/molecules/Panel'
import type { Session } from '@/interfaces/auth'
import type { DContract } from '@/interfaces/db'
import { useSendForReview } from '@/hooks/use-send-for-review'
import { pushLocalContract } from '@/lib/db/push-local-contract'
import { NOT_ON_SERVER } from '@/lib/db/send-for-review'
import { counterpartyById } from '@/lib/master/counterparty-by-id'
import { partyWithEmail } from '@/lib/master/party-label'

interface SendReviewPanelProps {
  c: DContract
  session: Session
  /* AI suggestions not followed: sending still works, after one question */
  suggestions: number
}

/* Sends the draft to the second party. The button always works: AI suggestions only ask once, the person decides.
   A draft only this browser has is first put on the server, or the second party would never see it. */
export default function SendReviewPanel({ c, session, suggestions }: SendReviewPanelProps) {
  const { send, busy, error } = useSendForReview(c, session)
  const [asking, setAsking] = useState(false)
  const [pushing, setPushing] = useState(false)
  const [pushError, setPushError] = useState('')
  const party = counterpartyById(c.counterpartyId)

  if (!c.apiId)
    return (
      <Panel title="Kirim ke pihak kedua">
        <Callout tone="red" icon="alert">{NOT_ON_SERVER}</Callout>
        {pushError && <FormAlert>{pushError}</FormAlert>}
        <Btn
          icon="refresh"
          disabled={pushing}
          onClick={async () => {
            setPushing(true)
            setPushError(await pushLocalContract(c))
            setPushing(false)
          }}
        >
          {pushing ? 'Menyimpan ke server...' : 'Simpan ke server'}
        </Btn>
      </Panel>
    )

  return (
    <Panel title="Kirim ke pihak kedua" desc="Setelah dikirim, pihak kedua bisa memberi komentar per pasal. Isi kontrak dikunci kecuali mereka meminta perubahan.">
      {party && (
        <p className="text-[1.5rem] leading-[1.5] [&_strong]:font-[450]">
          Akan dikirim ke: <strong>{partyWithEmail(party)}</strong>
        </p>
      )}
      {error && <FormAlert>{error}</FormAlert>}
      <div>
        <Btn icon="arrow" onClick={() => (suggestions ? setAsking(true) : send(false))} disabled={busy}>
          {busy ? 'Mengirim...' : 'Kirim untuk ditinjau'}
        </Btn>
      </div>
      <ConfirmDialog
        open={asking}
        title={`Kirim tanpa mengikuti ${suggestions} saran AI?`}
        text="AI hanya memberi saran. Kontrak tetap sah dikirim, dan pilihan Anda dicatat."
        confirmLabel="Ya, kirim"
        cancelLabel="Lihat saran dulu"
        onConfirm={() => {
          setAsking(false)
          send(true)
        }}
        onCancel={() => setAsking(false)}
      />
    </Panel>
  )
}
