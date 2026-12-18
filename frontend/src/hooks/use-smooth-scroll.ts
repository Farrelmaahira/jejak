import { useEffect, useRef } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Lenis from 'lenis'
import { setLenis } from '@/lib/dom/scroll-to'

gsap.registerPlugin(ScrollTrigger)

/* Lenis smooth scroll on GSAP's ticker, so ScrollTrigger scrubs read the same scroll position. Off under reduced motion. */
export function useSmoothScroll(on = true, paused = false) {
  const lenisRef = useRef<Lenis | null>(null)

  useEffect(() => {
    if (!on || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    // nested scroll areas (dropdowns, dialogs, the menu) keep their own wheel
    const lenis = new Lenis({ lerp: 0.1, allowNestedScroll: true, stopInertiaOnNavigate: true })
    lenisRef.current = lenis
    setLenis(lenis)
    lenis.on('scroll', ScrollTrigger.update)
    const tick = (time: number) => lenis.raf(time * 1000)
    gsap.ticker.add(tick)
    gsap.ticker.lagSmoothing(0)
    return () => {
      gsap.ticker.remove(tick)
      gsap.ticker.lagSmoothing(500, 33)
      lenis.destroy()
      lenisRef.current = null
      setLenis(null)
    }
  }, [on])

  useEffect(() => {
    if (paused) lenisRef.current?.stop()
    else lenisRef.current?.start()
  }, [paused])
}
