import { useState } from 'react'
import type { Session } from '@/interfaces/auth'
import type { DContract } from '@/interfaces/db'
import { loadContract } from '@/lib/api/load-contract'
import { signContract } from '@/lib/api/sign-contract'
import { upsertContract } from '@/lib/db/upsert-contract'
import type { SignKey } from '@/lib/dash/sign-steps'
import { applyMeterai } from '@/lib/db/apply-meterai'
import { db } from '@/lib/db/db'
import { sign } from '@/lib/db/sign'

/* Signing a contract: the drawn signature, the server call, and the local copy that follows a confirmed save. */
export function useContractSigning(c: DContract, session: Session) {
  const [image, setImage] = useState<string | null>(null)
  const [signError, setSignError] = useState('')
  const [signing, setSigning] = useState(false)

  // Signatures are stored as files on the server first; the local copy only follows a confirmed save.
  const signOnServer = async (who: SignKey): Promise<boolean> => {
    if (!c.apiId) return false
    setSigning(true)
    setSignError('')
    try {
      let payload: FormData | { metode: string; referensi?: string }
      if (image) {
        const imageResponse = await fetch(image)
        if (!imageResponse.ok) throw new Error('signature image could not be read')
        const imageBlob = await imageResponse.blob()
        payload = new FormData()
        payload.append('metode', 'simulasi')
        payload.append('signature_image', imageBlob, 'signature.png')
      } else {
        payload = { metode: 'simulasi', referensi: `sig_${who === 'desa' ? 'desa' : 'vendor'}_${session.name}` }
      }

      const res = await signContract(c.apiId, payload)
      if (res.ok) sign(c.code, who, session, image ?? undefined)
      // Either way the server's word wins: who signed, the seal it made, or a signature that was already there (409).
      const fresh = await loadContract(c.apiId, session.role)
      if (fresh) upsertContract(fresh)
      if (!res.ok) {
        setSignError(`Tanda tangan belum tersimpan. ${res.error}`)
        return false
      }
      setImage(null)
      return true
    } catch {
      setSignError('Tanda tangan belum tersimpan. Gambar tanda tangan tidak dapat diproses.')
      return false
    } finally {
      setSigning(false)
    }
  }

  // One click for the village. The refresh after signing brings the e-meterai paired with the server's signature (toDContract),
  // so the stamp is only added here when that refresh did not land, or for an old copy that has the signature but no stamp.
  const act = async (key: SignKey) => {
    if (key === 'pihak') return void (await signOnServer('pihak'))
    if (!c.signatures.desa && !(await signOnServer('desa'))) return
    const now = db.get().contracts.find((x) => x.code === c.code)
    if (!now?.signatures.meterai) applyMeterai(c.code, session)
  }

  return { image, setImage, signing, signError, act }
}
