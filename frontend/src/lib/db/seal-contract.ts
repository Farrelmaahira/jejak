import { find } from '@/lib/db/find'
import { sha256 } from '@/lib/contracts/sha256'
import { canonicalText } from '@/lib/db/canonical-text'
import { update } from '@/lib/db/update'
import { nowIso } from '@/lib/dates/now-iso'
import { latestVersion } from '@/lib/db/latest-version'

export async function sealContract(code: string) {
  const c = find(code)
  // a server contract is sealed by the server itself at the last signature; a local seal would hash a different text
  if (!c || c.apiId) return
  const hash = await sha256(canonicalText(c))
  update(code, (x) => ({ ...x, seals: [...x.seals, { hash, at: nowIso(), prev: x.seals[x.seals.length - 1]?.hash ?? null, versionNo: latestVersion(x).no }] }))
}
