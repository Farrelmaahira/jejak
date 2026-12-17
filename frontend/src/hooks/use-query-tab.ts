import { useEffect } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'

/* A tab kept in the address (?tab=). The first key is the default and keeps the address clean.
   aliases maps old keys (bookmarks, notifications) to a tab; the old key is returned as `section`. */
export function useQueryTab(keys: string[], aliases: Record<string, string> = {}) {
  const params = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()
  const wanted = params.get('tab') ?? ''
  const resolved = keys.includes(wanted) ? wanted : aliases[wanted]
  const tab = resolved && keys.includes(resolved) ? resolved : keys[0]
  // a ?tab= that is neither a tab nor an old key is dropped from the address (a known one may wait for its tab to appear)
  const unknown = wanted !== '' && !keys.includes(wanted) && !(wanted in aliases)
  useEffect(() => {
    if (unknown) router.replace(pathname, { scroll: false })
  }, [unknown, pathname, router])

  return {
    tab,
    section: tab === wanted ? null : wanted || null,
    go: (k: string) => router.replace(k === keys[0] ? pathname : `${pathname}?tab=${k}`, { scroll: false }),
  }
}
