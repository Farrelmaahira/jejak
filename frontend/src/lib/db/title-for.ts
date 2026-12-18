import type { TemplateKey } from '@/interfaces/drafting'

const PREFIX: Record<TemplateKey, string> = { pengadaan: 'Pengadaan', hibah: 'Hibah', bumdes: 'Kerja sama', sewa: 'Sewa' }

/* Contract title: the type, then the work ("Pengadaan besi 30 kg"). Work that already starts with the type keeps it once. */
export const titleFor = (t: TemplateKey, work: string) => {
  const w = work.trim().replace(/\.$/, '')
  const p = PREFIX[t]
  if (w.toLowerCase().startsWith(`${p.toLowerCase()} `) || w.toLowerCase() === p.toLowerCase()) return `${p}${w.slice(p.length)}`
  // an ordinary word goes lower case after the type ("Semen" -> "semen"); an acronym or a word in capitals stays ("UJI", "BUMDes", "PVC")
  const plainWord = /^\p{Lu}\p{Ll}/u.test(w)
  return `${p} ${plainWord ? w.charAt(0).toLowerCase() + w.slice(1) : w}`
}
