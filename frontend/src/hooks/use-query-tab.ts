import { useEffect } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'

/* A tab kept in the address (?tab=) on pages with plain tabs; the first key is the default and keeps the address clean, an unknown value is dropped. */
export function useQueryTab(keys: string[]) {
  const params = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()
  const wanted = params.get('tab') ?? ''
  const tab = keys.includes(wanted) ? wanted : keys[0]

  useEffect(() => {
    if (wanted && !keys.includes(wanted)) router.replace(pathname, { scroll: false })
  }, [wanted, keys, pathname, router])

  const go = (name: string) => router.replace(name === keys[0] ? pathname : `${pathname}?tab=${encodeURIComponent(name)}`, { scroll: false })
  return { tab, go }
}
