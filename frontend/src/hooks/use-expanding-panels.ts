import { useLayoutEffect, useState, type RefObject } from 'react'
import gsap from 'gsap'

const OPEN_GROW = 2.4

/* One panel open at a time. On wide screens the open panel widens while the others narrow (flex-grow);
   on every screen its body (illustration and note) opens to its own height. Reduced motion snaps instead of easing. */
export function useExpandingPanels(root: RefObject<HTMLElement | null>, initial = 0) {
  const [active, setActive] = useState(initial)

  useLayoutEffect(() => {
    const el = root.current
    if (!el) return
    const duration = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 0.8
    const wide = window.matchMedia('(min-width: 1024px)').matches
    const tweens = gsap.utils.toArray<HTMLElement>('[data-panel]', el).flatMap((panel, i) => {
      const open = i === active
      const bodies = panel.querySelectorAll('[data-panel-body]')
      const list = [gsap.to(bodies, { height: open ? 'auto' : 0, autoAlpha: open ? 1 : 0, duration, ease: 'expo.out', overwrite: true })]
      if (wide) list.push(gsap.to(panel, { flexGrow: open ? OPEN_GROW : 1, duration, ease: 'expo.out', overwrite: true }))
      return list
    })
    // kill, not revert: the panels keep the state they reached
    return () => tweens.forEach((t) => t.kill())
  }, [root, active])

  return { active, setActive }
}
