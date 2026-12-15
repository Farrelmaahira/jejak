import { useState } from 'react'
import type { Meterai, Signature } from '@/interfaces/db'
import { nowIso } from '@/lib/dates/now-iso'
import { newMeteraiSerial } from '@/lib/db/new-meterai-serial'

/* Letter date, the village head's drawn signature and the e-meterai of the review step. */
export function useLetterSigning(signer: string) {
  const [date, setDate] = useState('')
  const [signature, setSignature] = useState<Signature | null>(null)
  const [meterai, setMeterai] = useState<Meterai | null>(null)

  // The head's signature carries the e-meterai with it (one step); clearing it clears the stamp too.
  const draw = (image: string | null) => {
    setSignature(image ? { by: signer, at: nowIso(), image } : null)
    setMeterai((m) => (image ? (m ?? { serial: newMeteraiSerial(), at: nowIso() }) : null))
  }

  return {
    date,
    signature,
    meterai,
    draw,
    stampDate: () => setDate(nowIso()),
    signatures: signature ? { desa: signature, ...(meterai ? { meterai } : {}) } : undefined,
  }
}
