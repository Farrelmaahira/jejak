/* One address per contract: /dashboard/kontrak/<server number>, the number people see (SPK-1-0005), which stays the same
   through revisions; the local code until the server has numbered it. Always encoded, and ?tab= only when it is not the default. */

// the first tab of data/dash-tabs (not imported: that file pulls in the tab components)
const DEFAULT_TAB = 'ringkasan'

const href = (segment: string, tab?: string) =>
  `/dashboard/kontrak/${encodeURIComponent(segment)}${tab && tab !== DEFAULT_TAB ? `?tab=${encodeURIComponent(tab)}` : ''}`

export const contractSegment = (c: { number?: string; code: string }) => c.number || c.code

export const contractHref = (c: { number?: string; code: string }, tab?: string) => href(contractSegment(c), tab)

/* For sources that only know the server id (audit trail, termin, activity): the contract page then moves to the canonical address */
export const contractHrefById = (id: number | string, tab?: string) => href(String(id), tab)

/* The route segment as written, decoded; a malformed escape is taken as it is */
export function decodeSegment(s: string) {
  try {
    return decodeURIComponent(s)
  } catch {
    return s
  }
}
