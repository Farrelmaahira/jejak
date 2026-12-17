import { useEffect, useState } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { decodeSegment, tabHref } from '@/lib/dash/contract-href'

type Locate = (name: string) => { tab: string; section?: string } | null

/* A tab kept in the address (?tab=) and, on contract pages, a section in the #hash. The first key is the default and keeps the address clean.
   With `locate`, an old or section name in ?tab= (?tab=draf, ?tab=dokumen) is rewritten to the canonical form (?tab=isi#draf)
   without a new history entry; any other unknown value is dropped. `go` takes a tab key or a section name. */
export function useQueryTab(keys: string[], locate?: Locate) {
  const params = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()
  const wanted = params.get('tab') ?? ''
  const found = keys.includes(wanted) ? { tab: wanted } : locate?.(wanted) ?? null
  const tab = found && keys.includes(found.tab) ? found.tab : keys[0]
  // the #section, read after each navigation (Next's replace does not fire hashchange, so go() sets it too)
  const [hash, setHash] = useState('')
  useEffect(() => {
    const read = () => setHash(decodeSegment(window.location.hash.slice(1)))
    const t = setTimeout(read, 0)
    window.addEventListener('hashchange', read)
    return () => {
      clearTimeout(t)
      window.removeEventListener('hashchange', read)
    }
  }, [params, pathname])

  const canonical = wanted === '' || keys.includes(wanted) ? null : locate && found ? tabHref(pathname, wanted) : pathname
  useEffect(() => {
    if (canonical) router.replace(canonical, { scroll: false })
  }, [canonical, router])

  const go = (name: string) => {
    router.replace(locate ? tabHref(pathname, name) : name === keys[0] ? pathname : `${pathname}?tab=${encodeURIComponent(name)}`, { scroll: false })
    setHash(locate?.(name)?.section ?? '')
  }
  return { tab, section: hash || found?.section || null, go }
}
