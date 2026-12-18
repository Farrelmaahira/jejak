import { useState } from 'react'
import type { Kop, KopLogo } from '@/interfaces/drafting'
import { useKop } from '@/hooks/use-kop'
import { kopFields } from '@/data/kop-fields'

// a logo is an https link or an uploaded file of this API (/files/<id>)
const okLogo = (s: string) => !s || /^https:\/\//i.test(s) || s.startsWith('/')

/* The letterhead form of /dashboard/kop-surat: a working copy, checked here, then saved on the server on "Simpan kop surat" */
export function useKopForm(villageId: string) {
  const { kop, save } = useKop(villageId)
  // null until the person types: the form follows the saved head (which may arrive from the server a moment later)
  const [edit, setForm] = useState<Kop | null>(null)
  const form = edit ?? kop
  const [saved, setSaved] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const touched = () => {
    setSaved(false)
    setError('')
  }
  return {
    form,
    saved,
    saving,
    error,
    set: (k: keyof Kop, v: string) => {
      setForm({ ...form, [k]: v })
      touched()
    },
    /* one of the two logos: an uploaded file (with its id) or a typed link (which drops the id) */
    setLogo: (k: KopLogo, url: string, fileId?: string) => {
      setForm({ ...form, [k]: url, [`${k}FileId`]: fileId })
      touched()
    },
    save: async () => {
      const next = { ...form, logo: form.logo.trim(), logoProvinsi: (form.logoProvinsi ?? '').trim() }
      if (!next.desa.trim()) return setError('Nama desa wajib diisi.')
      const long = kopFields.find((f) => next[f.key].trim().length > f.max)
      if (long) return setError(`${long.label} paling panjang ${long.max} karakter.`)
      if (!okLogo(next.logo) || !okLogo(next.logoProvinsi)) return setError('Tautan logo harus diawali https://, atau unggah berkas logonya.')
      setSaving(true)
      const r = await save(next)
      setSaving(false)
      if (!r.ok) return setError(`Kop surat belum tersimpan. ${r.error}`)
      setForm(null)
      setSaved(true)
    },
    unchanged: JSON.stringify(form) === JSON.stringify(kop),
  }
}
