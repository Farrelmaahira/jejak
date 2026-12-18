'use client'

import type { ReactNode } from 'react'
import SignatureImage from '@/components/atoms/SignatureImage'
import type { Signature as SignatureData } from '@/interfaces/db'
import { fmtDate } from '@/lib/dates/fmt-date'
import { useFileImage } from '@/hooks/use-file-image'

interface SignBlockProps {
  /* "Pihak Pertama", "Kepala Desa" ... */
  role: string
  name: string
  signature?: SignatureData
  /* Shown while nobody has signed yet */
  emptyText: string
  /* Under the name, e.g. "Kepala Desa Sukamaju" */
  position?: string
  /* Laid over the signature, for example the e-meterai */
  children?: ReactNode
}

/* One signing slot on a letter: the handwriting, then the name (bold, underlined), the position and the date. */
export default function SignBlock({ role, name, signature, emptyText, position, children }: SignBlockProps) {
  const stored = useFileImage(signature?.image ? undefined : signature?.fileId)
  const src = signature?.image ?? stored
  return (
    <div className="grid gap-6 text-center">
      <p className="text-[1.2rem] text-dim uppercase">{role}</p>
      <div className="items-center border-b-[0.1rem] border-b-ink border-solid flex h-110 justify-center pb-6 relative">
        {src ? <SignatureImage src={src} name={name} /> : signature ? <span className="text-[1.3rem] text-dim">Ditandatangani secara elektronik</span> : <span className="text-[1.3rem] text-dim">{emptyText}</span>}
        {children}
      </div>
      <strong className="text-[1.5rem] font-[600] underline underline-offset-4">{name}</strong>
      {position && <span className="text-[1.3rem]">{position}</span>}
      {signature && <small className="text-[1.2rem] text-dim">{fmtDate(signature.at)}</small>}
    </div>
  )
}
