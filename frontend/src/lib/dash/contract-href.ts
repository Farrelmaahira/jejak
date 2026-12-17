/* The four tabs of a contract page, keyed as they are named, and the sections inside each.
   Only these keys go in ?tab=; a section is the #hash (?tab=isi#draf). Kept here (no imports), so the node tests can load it; data/dash-tabs takes the sections from it. */
export const tabSections: Record<string, string[]> = {
  ringkasan: ['ringkasan', 'publikasi', 'segel', 'riwayat'],
  isi: ['draf', 'audit', 'peninjauan', 'tanda-tangan', 'spk'],
  pekerjaan: ['progres', 'termin'],
  laporan: ['laporan'],
}

export const DEFAULT_TAB = 'ringkasan'

// tab keys of older links (bookmarks, notifications already sent)
const oldTabKeys: Record<string, string> = { dokumen: 'isi' }

/* Where a name points: a tab key, a section (with its tab), or an old key; null when unknown */
export function locate(name: string): { tab: string; section?: string } | null {
  if (name in tabSections) return { tab: name }
  const tab = Object.keys(tabSections).find((t) => tabSections[t].includes(name))
  if (tab) return { tab, section: name }
  return name in oldTabKeys ? { tab: oldTabKeys[name] } : null
}

/* One address per contract: /dashboard/kontrak/<server number>, the number people see (SPK-1-0005), which stays the same
   through revisions; the local code until the server has numbered it. Always encoded.
   A tab or section name becomes ?tab=<tab> (left out for Ringkasan) plus #<section>, so callers can pass nextStep().tab as is. */

/* path + ?tab= + #section for a tab key, a section or an old key; an unknown name gives the bare path */
export function tabHref(path: string, name?: string) {
  const at = name ? locate(name) : null
  if (!at) return path
  return `${path}${at.tab === DEFAULT_TAB ? '' : `?tab=${at.tab}`}${at.section && at.section !== at.tab ? `#${at.section}` : ''}`
}

const href = (segment: string, name?: string) => tabHref(`/dashboard/kontrak/${encodeURIComponent(segment)}`, name)

export const contractSegment = (c: { number?: string; code: string }) => c.number || c.code

export const contractHref = (c: { number?: string; code: string }, section?: string) => href(contractSegment(c), section)

/* For sources that only know the server id (audit trail, termin, activity): the contract page then moves to the canonical address */
export const contractHrefById = (id: number | string, section?: string) => href(String(id), section)

/* The route segment as written, decoded; a malformed escape is taken as it is */
export function decodeSegment(s: string) {
  try {
    return decodeURIComponent(s)
  } catch {
    return s
  }
}
