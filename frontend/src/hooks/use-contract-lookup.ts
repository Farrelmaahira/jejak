import { useEffect, useState } from 'react'
import { useParams, useRouter, useSearchParams } from 'next/navigation'
import { useDash } from '@/hooks/use-dash'
import { useServerContract } from '@/hooks/use-server-contract'
import type { DContract } from '@/interfaces/db'
import { listPublicContracts } from '@/lib/api/list-public-contracts'
import { publicToContract } from '@/lib/contracts/public-to-contract'
import { db } from '@/lib/db/db'
import { scopeContracts } from '@/lib/db/scope-contracts'
import { contractHref, contractSegment, decodeSegment, fromSegments, idFromNumber } from '@/lib/dash/contract-href'

/* The contract of the /kontrak/[code]/[[...bagian]] page: found locally, loaded from the server, or (for citizens) taken from the public list.
   Old addresses (local code, server id, ?tab=…#…) still open it, then the address moves to the canonical one (contractHref) without a new history entry. */
export function useContractLookup() {
  const { code: raw = '', bagian } = useParams<{ code: string; bagian?: string[] }>()
  const code = decodeSegment(raw)
  const router = useRouter()
  const params = useSearchParams()
  const { session } = useDash()
  const d = db.use()
  const role = session.role
  const [published, setPublished] = useState<DContract | null>(null)
  // the canonical server number, the local code, or the server id (older links, audit trail, termin)
  const mine = scopeContracts(d, role)
  const byId = idFromNumber(code)
  // an old number (SPK-1-0005 after the prefix became PRK) falls back to the id it carries
  const local = mine.find((x) => x.number === code || x.code === code || String(x.apiId) === code) ?? (byId ? mine.find((x) => String(x.apiId) === byId) : undefined)

  useEffect(() => {
    if (role.role !== 'warga' || local) return
    let active = true
    listPublicContracts().then((r) => {
      const found = r.ok ? r.data.find((x) => x.nomor === code || String(x.id) === code) : undefined
      if (active && found) setPublished(publicToContract(found, false))
    })
    return () => {
      active = false
    }
  }, [code, local, role])

  const c = local || published
  const canonical = c ? contractSegment(c) : null
  const legacy = params.get('tab')
  const part = fromSegments(bagian) ? bagian?.[0] : undefined
  useEffect(() => {
    if (!canonical) return
    // keep where the link pointed: an old #section or ?tab= first, else the part in the path; an unknown part goes to the base
    const target = contractHref({ code: canonical }, window.location.hash.slice(1) || legacy || part)
    if (target !== window.location.pathname + window.location.search + window.location.hash) router.replace(target, { scroll: false })
  }, [canonical, legacy, part, router])
  // A contract known here is still refreshed once: the other party may have signed it, or the server sealed it, on another device.
  // while it waits on the other party (review, signatures) it is checked again every so often
  const loading = useServerContract(code, local?.apiId, role, role.role !== 'warga' && (!c || Boolean(local?.apiId)), local?.status === 'ditinjau')
  return { code, c, loading: loading && !c, session }
}
