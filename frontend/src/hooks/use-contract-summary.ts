import { useState } from 'react'
import type { SealedContract, SummaryPoints } from '@/interfaces/contract'
import { apiRequest } from '@/lib/api/api-request'
import { isSummaryPoints } from '@/lib/contracts/is-summary-points'
import { localSummary } from '@/lib/contracts/local-summary'

/* Asks the server (ai-engine, cached per seal) for a citizen summary; falls back to local rules, and says so, when it cannot answer. */
export function useContractSummary(c: SealedContract) {
  const [summary, setSummary] = useState<SummaryPoints | null>(null)
  const [loading, setLoading] = useState(false)
  const [notice, setNotice] = useState('')

  const summarize = async () => {
    setLoading(true)
    setNotice('')
    // seed and simulation contracts have no server copy, so only the local rules can summarise them
    const r = c.apiId ? await apiRequest<unknown>(`/public/contracts/${c.apiId}/ringkasan`) : null
    if (r?.ok && isSummaryPoints(r.data)) {
      setSummary({ lead: r.data.lead, items: r.data.items })
    } else {
      setSummary(localSummary(c))
      setNotice(`${r && !r.ok ? `${r.error} ` : ''}Ringkasan sementara disusun dari aturan lokal, bukan oleh AI.`)
    }
    setLoading(false)
  }

  return { summary, loading, notice, summarize }
}
