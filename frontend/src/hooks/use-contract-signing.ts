import { useState } from 'react'
import type { Session } from '@/interfaces/auth'
import type { DContract } from '@/interfaces/db'
import { signContract } from '@/lib/api/sign-contract'
import { refreshContract } from '@/lib/contracts/refresh-contract'
import { newMeteraiSerial } from '@/lib/db/new-meterai-serial'
import type { SignKey } from '@/lib/dash/sign-steps'
import { sign } from '@/lib/db/sign'

const SIGN_TYPES = ['image/png', 'image/jpeg', 'image/webp']
const MAX_SIGN_BYTES = 1024 * 1024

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
      let blob: Blob | null = null
      if (image) {
        const imageResponse = await fetch(image)
        if (!imageResponse.ok) throw new Error('signature image could not be read')
        blob = await imageResponse.blob()
        if (!SIGN_TYPES.includes(blob.type)) return fail('Gambar tanda tangan harus PNG, JPEG, atau WebP.')
        if (blob.size > MAX_SIGN_BYTES) return fail('Gambar tanda tangan paling besar 1 MB. Gambar ulang dengan goresan lebih sederhana.')
      }
      // the village signature carries the e-meterai; a serial already used (409) gets one new serial and one more try
      const send = (serial?: string) => {
        if (blob) {
          const form = new FormData()
          form.append('signature_image', blob, 'signature.png')
          if (serial) form.append('meteraiSerial', serial)
          return signContract(c.apiId!, form)
        }
        return signContract(c.apiId!, { referensi: `sig_${who === 'desa' ? 'desa' : 'vendor'}_${session.name}`, ...(serial && { meteraiSerial: serial }) })
      }
      let res = await send(who === 'desa' ? newMeteraiSerial() : undefined)
      if (!res.ok && res.status === 409 && who === 'desa' && /meterai/i.test(res.error)) res = await send(newMeteraiSerial())
      if (res.ok) sign(c.code, who, session, image ?? undefined)
      // Either way the server's word wins: who signed, the e-meterai and seal it made, or a signature that was already there (409).
      await refreshContract(c.apiId, session.role)
      if (!res.ok) return fail(`Tanda tangan belum tersimpan. ${res.error}`)
      setImage(null)
      return true
    } catch {
      return fail('Tanda tangan belum tersimpan. Gambar tanda tangan tidak dapat diproses.')
    } finally {
      setSigning(false)
    }
  }

  const fail = (text: string) => {
    setSignError(text)
    return false
  }

  // one click for each party; the e-meterai comes with the village signature from the server
  const act = async (key: SignKey) => {
    if (key === 'pihak') return void (await signOnServer('pihak'))
    if (!c.signatures.desa) await signOnServer('desa')
  }

  return { image, setImage, signing, signError, act }
}
