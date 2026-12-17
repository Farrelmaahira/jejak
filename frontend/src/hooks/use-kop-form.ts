import { useState } from 'react'
import type { Kop, KopLogo } from '@/interfaces/drafting'
import { useKop } from '@/hooks/use-kop'

/* The letterhead form of /dashboard/kop-surat: a working copy, saved on "Simpan kop surat" */
export function useKopForm(villageId: string) {
  const { kop, save } = useKop(villageId)
  // null until the person types: the form follows the saved head (which may arrive with the contracts a moment later)
  const [edit, setForm] = useState<Kop | null>(null)
  const form = edit ?? kop
  const [saved, setSaved] = useState(false)
  return {
    form,
    saved,
    set: (k: keyof Kop, v: string) => {
      setForm({ ...form, [k]: v })
      setSaved(false)
    },
    /* one of the two logos: an uploaded file (with its id) or a typed link (which drops the id) */
    setLogo: (k: KopLogo, url: string, fileId?: string) => {
      setForm({ ...form, [k]: url, [`${k}FileId`]: fileId })
      setSaved(false)
    },
    save: () => {
      save({ ...form, logo: form.logo.trim(), logoProvinsi: (form.logoProvinsi ?? '').trim() })
      setSaved(true)
    },
    unchanged: JSON.stringify(form) === JSON.stringify(kop),
  }
}
