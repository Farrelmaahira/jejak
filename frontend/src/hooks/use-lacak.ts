import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useParams, useRouter, useSearchParams } from 'next/navigation'
import { usePublicContract } from '@/hooks/use-public-contract'
import { usePublishedContracts } from '@/hooks/use-published-contracts'
import { useSealLookup } from '@/hooks/use-seal-lookup'
import { getSession } from '@/lib/auth/get-session'
import { loginToReport } from '@/lib/auth/login-to-report'
import { findContract } from '@/lib/contracts/find-contract'
import { scrollToTarget } from '@/lib/dom/scroll-to'

/* State and actions of the public "Lacak kontrak" page: search, the opened contract and the report picker. */
export function useLacak() {
  const router = useRouter()
  const legacy = useSearchParams().get('q')
  const segment = useParams<{ q?: string[] }>().q?.[0]
  const q = segment ? decodeURIComponent(segment) : (legacy ?? '')
  const { registry: loaded, error, loading } = usePublishedContracts()
  const list = loaded ?? []
  const seal = useSealLookup(q)
  const [input, setInput] = useState(q)
  const [reportCode, setReportCode] = useState('')
  const resultRef = useRef<HTMLElement>(null)
  const reportRef = useRef<HTMLElement>(null)

  // the search box follows the address bar (back/forward, links)
  const [lastQ, setLastQ] = useState(q)
  if (q !== lastQ) {
    setLastQ(q)
    setInput(q)
  }

  // codes and ids match the loaded list; a sealed hash matches the contract the server named
  const found = list.find((c) => String(c.apiId) === q || (seal.contractId !== undefined && c.apiId === seal.contractId)) ?? findContract(list, q)
  // the opened contract and the one picked for a report get their full published text (clauses, hash)
  const foundDetail = usePublicContract(found?.apiId)
  const reportDetail = usePublicContract(list.find((c) => c.code === reportCode)?.apiId)
  const registry = list.map((c) => (reportDetail?.ok && reportDetail.data.code === c.code ? reportDetail.data : c))

  // the report picker follows the opened contract, and starts on the first one
  const syncKey = `${found?.code ?? ''}|${registry.length}`
  const [lastSync, setLastSync] = useState('')
  if (syncKey !== lastSync) {
    setLastSync(syncKey)
    if (found) setReportCode(found.code)
    else if (!reportCode && registry[0]) setReportCode(registry[0].code)
  }

  const setQuery = (value: string) => router.push(value ? `/lacak/${encodeURIComponent(value)}` : '/lacak', { scroll: false })
  const scrollToResult = () => requestAnimationFrame(() => scrollToTarget(resultRef.current))

  const open = (code: string) => {
    setQuery(code)
    scrollToResult()
  }

  const search = (e: FormEvent) => {
    e.preventDefault()
    const value = input.trim()
    setQuery(value)
    if (value) scrollToResult()
  }

  // old links (/lacak?q=KODE) move to the clean path
  useEffect(() => {
    if (legacy && !segment) router.replace(`/lacak/${encodeURIComponent(legacy)}${window.location.hash}`, { scroll: false })
  }, [legacy, segment, router])

  // a contract path opens on its detail, not on the hero
  const shown = foundDetail?.ok ? foundDetail.data.code : ''
  const scrolledFor = useRef('')
  useEffect(() => {
    if (!segment || !shown || scrolledFor.current === shown) return
    scrolledFor.current = shown
    // back from signing in to report (#lapor): straight to the form with this contract picked
    const toReport = window.location.hash === '#lapor'
    // one jump, after the detail has painted; a smooth scroll here raced Lenis while the page was still growing
    requestAnimationFrame(() => {
      if (toReport) setReportCode(shown)
      scrollToTarget(toReport ? reportRef.current : resultRef.current, { immediate: true })
    })
  }, [segment, shown])

  const goReport = () => {
    // only a signed-in citizen can send a report: a guest signs in first and comes back to the form
    if (!getSession()) return router.push(loginToReport(found?.code ?? ''))
    if (found) setReportCode(found.code)
    scrollToTarget(reportRef.current)
  }

  return {
    q, input, setInput, registry, resultRef, reportRef, reportCode, setReportCode, open, search, goReport,
    loading: loading || seal.pending || (Boolean(found) && !foundDetail),
    error: error || (foundDetail?.ok === false ? foundDetail.error : ''),
    found: foundDetail?.ok ? foundDetail.data : undefined,
    reportError: reportDetail?.ok === false ? reportDetail.error : '',
  }
}
