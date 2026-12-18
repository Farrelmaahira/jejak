import { useEffect, useRef } from 'react'
import { scrollToTarget } from '@/lib/dom/scroll-to'

/* Scrolls the element into view when `key` changes (not on the first render), if its top is above the viewport. */
export function useScrollOnChange<T extends HTMLElement>(key: unknown) {
  const ref = useRef<T>(null)
  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    const el = ref.current
    if (el && el.getBoundingClientRect().top < 0) scrollToTarget(el)
  }, [key])
  return ref
}
