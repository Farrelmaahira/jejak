import type Lenis from 'lenis'

/* The page's Lenis instance (public pages only), so code scrolls through it instead of fighting it */
let lenis: Lenis | null = null
export const setLenis = (l: Lenis | null) => {
  lenis = l
}

/* Scroll to an element, or to the top with 0: through Lenis when it runs (a native smooth scroll would fight its own), natively otherwise */
export function scrollToTarget(target: HTMLElement | 0 | null | undefined, { immediate = false } = {}) {
  if (target == null) return
  if (lenis) {
    // content may have just grown (a detail that loaded), so Lenis re-measures before it moves
    lenis.resize()
    lenis.scrollTo(target, { immediate })
    return
  }
  const behavior: ScrollBehavior = immediate ? 'instant' : 'smooth'
  if (target === 0) window.scrollTo({ top: 0, behavior })
  else target.scrollIntoView({ behavior, block: 'start' })
}
