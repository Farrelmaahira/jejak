import { useState } from 'react'
import type { SealedContract, SummaryPoints } from '@/interfaces/contract'
import { isSummaryPoints } from '@/lib/contracts/is-summary-points'
import { localSummary } from '@/lib/contracts/local-summary'
import { summaryPayload } from '@/lib/contracts/summary-payload'

/* Asks the ai-engine for a citizen summary; falls back to local rules when it cannot answer. */
export function useContractSummary(c: SealedContract) {
  const [summary, setSummary] = useState<SummaryPoints | null>(null)
  const [loading, setLoading] = useState(false)
  const [notice, setNotice] = useState('')

  const summarize = async () => {
    setLoading(true)
    setNotice('')
    try {
      const res = await fetch('/api/summarize', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(summaryPayload(c)) })
      const data: unknown = await res.json().catch(() => null)
      if (!res.ok || !isSummaryPoints(data)) throw new Error('ringkasan tidak tersedia')
      setSummary({ lead: data.lead, items: data.items })
    } catch {
      setSummary(localSummary(c))
      setNotice('Layanan AI belum dapat dihubungi. Ringkasan sementara disusun dari aturan lokal.')
    } finally {
      setLoading(false)
    }
  }

  return { summary, loading, notice, summarize }
}
