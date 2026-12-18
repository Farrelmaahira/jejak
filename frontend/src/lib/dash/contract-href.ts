/* The parts of a contract page, each with its own clean address: /dashboard/kontrak/<number>/<bagian>.
   Inside, a part is a tab (the component on screen) and a section (where it scrolls to). Kept here (no imports), so the node tests can load it;
   data/dash-tabs takes the sections from it. */
export const tabSections: Record<string, string[]> = {
  ringkasan: ['ringkasan'],
  isi: ['draf', 'audit', 'peninjauan', 'tanda-tangan', 'spk'],
  pekerjaan: ['progres', 'termin'],
  laporan: ['laporan'],
  riwayat: ['publikasi', 'segel', 'riwayat'],
}

export const DEFAULT_TAB = 'ringkasan'

/* The address segment (bagian) of each section; the overview has none */
const slugOf: Record<string, string> = {
  draf: 'draf',
  audit: 'audit',
  peninjauan: 'tinjauan',
  'tanda-tangan': 'tanda-tangan',
  spk: 'spk',
  progres: 'progres',
  termin: 'termin',
  publikasi: 'publikasi',
  segel: 'segel',
  riwayat: 'riwayat',
  laporan: 'laporan',
}
const sectionOfSlug = Object.fromEntries(Object.entries(slugOf).map(([section, slug]) => [slug, section]))

// a tab opens at its first part; old tab keys (links and notifications already sent) as well
const firstOf: Record<string, string> = { ringkasan: '', isi: 'draf', pekerjaan: 'progres', laporan: 'laporan', riwayat: 'riwayat', dokumen: 'draf' }

/* Where a name points: a tab key, a section, an address segment or an old key; null when unknown */
export function locate(name: string): { tab: string; section?: string } | null {
  const section = sectionOfSlug[name] ?? (name in slugOf ? name : null) ?? (name in firstOf ? sectionOfSlug[firstOf[name]] : null)
  if (name === DEFAULT_TAB || (name in firstOf && !firstOf[name])) return { tab: DEFAULT_TAB }
  if (!section) return null
  const tab = Object.keys(tabSections).find((t) => tabSections[t].includes(section))
  return tab ? { tab, section } : null
}

/* The part named by the address segments: none is the overview; an unknown segment, or more than one, is null (the page goes back to its base) */
export function fromSegments(bagian?: string[]) {
  if (!bagian?.length) return { tab: DEFAULT_TAB } as { tab: string; section?: string }
  return bagian.length === 1 && bagian[0] in sectionOfSlug ? locate(bagian[0]) : null
}

/* path + /<bagian> for a tab key, a section, a segment or an old key; the overview and an unknown name give the bare path */
export function partHref(path: string, name?: string) {
  const at = name ? locate(name) : null
  const slug = at?.section ? slugOf[at.section] : ''
  return slug ? `${path}/${slug}` : path
}

/* One address per contract: /dashboard/kontrak/<server number>, the number people see (PRK-1-0005), which stays the same
   through revisions; the local code until the server has numbered it. Always encoded, so callers can pass nextStep().tab as is. */
const href = (segment: string, name?: string) => partHref(`/dashboard/kontrak/${encodeURIComponent(segment)}`, name)

export const contractSegment = (c: { number?: string; code: string }) => c.number || c.code

export const contractHref = (c: { number?: string; code: string }, section?: string) => href(contractSegment(c), section)

/* For sources that only know the server id (audit trail, termin, activity): the contract page then moves to the canonical address */
export const contractHrefById = (id: number | string, section?: string) => href(String(id), section)

/* The server id inside a server number, for links made before the numbers changed prefix (SPK-1-0005 is now PRK-1-0005).
   Only <PREFIX>-<village id>-<zero-padded id>: a local code like PRK-2026-053 (a year, then 3 digits) is not one. */
// shortcut: reads the id from the number's shape; ask the server for a number→id lookup if the format changes again
export function idFromNumber(s: string): string | null {
  const m = /^[A-Z]{2,4}-(\d{1,3})-(\d{4,})$/.exec(s)
  return m ? String(Number(m[2])) : null
}

/* The number the server gives a new contract, straight from the POST /contracts answer (which has no number field yet):
   its own contractNumber when sent, else PRK-<village id>-<zero-padded id> as the server builds it (store_monitoring contractNomor). */
// shortcut: rebuilds the server's number format; use the answer's contractNumber only once POST /contracts returns it
export function serverNumber(r: { id: number; villageId?: number; contractNumber?: string }): string | undefined {
  if (r.contractNumber) return r.contractNumber
  return r.villageId ? `PRK-${r.villageId}-${String(r.id).padStart(4, '0')}` : undefined
}

/* The route segment as written, decoded; a malformed escape is taken as it is */
export function decodeSegment(s: string) {
  try {
    return decodeURIComponent(s)
  } catch {
    return s
  }
}
