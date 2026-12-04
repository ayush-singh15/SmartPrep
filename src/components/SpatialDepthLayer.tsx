import { useEffect } from 'react'
import { useApp } from '../hooks/AppContext'

/**
 * Lightweight Spatial UI pointer-glare & subtle 3D tilt controller.
 * Runs only on desktop fine-pointer devices when FX are enabled and reduced-motion is off.
 * Uses CSS custom properties (--sp-mx, --sp-my, --sp-rx, --sp-ry) on hovered spatial cards.
 */
export default function SpatialDepthLayer() {
  const { fxEnabled } = useApp()

  useEffect(() => {
    if (!fxEnabled) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    if (!window.matchMedia('(pointer: fine)').matches) return

    let activeCard: HTMLElement | null = null
    let activeRect: DOMRect | null = null
    let rafId: number | null = null
    let pendingEvent: { x: number; y: number; target: EventTarget | null } | null = null

    const resetCard = (el: HTMLElement | null) => {
      if (!el) return
      el.style.removeProperty('--sp-rx')
      el.style.removeProperty('--sp-ry')
      el.style.removeProperty('--sp-glare-o')
    }

    const flush = () => {
      rafId = null
      const ev = pendingEvent
      pendingEvent = null
      if (!ev) return

      const target = ev.target instanceof Element
        ? (ev.target.closest('.sp-card, .sp-home-preview, .sp-timeline-orbit') as HTMLElement | null)
        : null

      if (target !== activeCard) {
        resetCard(activeCard)
        activeCard = target
        activeRect = target ? target.getBoundingClientRect() : null
      }
      if (!target || !activeRect || activeRect.width <= 0 || activeRect.height <= 0) return

      const nx = Math.max(0, Math.min(1, (ev.x - activeRect.left) / activeRect.width))
      const ny = Math.max(0, Math.min(1, (ev.y - activeRect.top) / activeRect.height))
      const rx = ((0.5 - ny) * 4).toFixed(2)
      const ry = ((nx - 0.5) * 4).toFixed(2)

      target.style.setProperty('--sp-mx', `${(nx * 100).toFixed(1)}%`)
      target.style.setProperty('--sp-my', `${(ny * 100).toFixed(1)}%`)
      target.style.setProperty('--sp-rx', `${rx}deg`)
      target.style.setProperty('--sp-ry', `${ry}deg`)
      target.style.setProperty('--sp-glare-o', '1')
    }

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      pendingEvent = { x: e.clientX, y: e.clientY, target: e.target }
      if (rafId === null) {
        rafId = requestAnimationFrame(flush)
      }
    }

    const onScroll = () => {
      if (activeCard) activeRect = activeCard.getBoundingClientRect()
    }

    const onLeave = () => {
      resetCard(activeCard)
      activeCard = null
      activeRect = null
    }

    window.addEventListener('pointermove', onMove, { passive: true })
    window.addEventListener('scroll', onScroll, { passive: true })
    document.addEventListener('mouseleave', onLeave)

    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId)
      resetCard(activeCard)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('scroll', onScroll)
      document.removeEventListener('mouseleave', onLeave)
    }
  }, [fxEnabled])

  return null
}
