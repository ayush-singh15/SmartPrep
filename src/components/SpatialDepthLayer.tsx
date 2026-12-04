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

    const resetCard = (el: HTMLElement | null) => {
      if (!el) return
      el.style.removeProperty('--sp-rx')
      el.style.removeProperty('--sp-ry')
      el.style.removeProperty('--sp-glare-o')
    }

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      const target = e.target instanceof Element
        ? (e.target.closest('.sp-card, .sp-home-preview, .sp-timeline-orbit') as HTMLElement | null)
        : null

      if (target !== activeCard) {
        resetCard(activeCard)
        activeCard = target
      }
      if (!target) return

      const rect = target.getBoundingClientRect()
      if (rect.width <= 0 || rect.height <= 0) return

      const nx = (e.clientX - rect.left) / rect.width // 0..1
      const ny = (e.clientY - rect.top) / rect.height // 0..1
      const rx = ((0.5 - ny) * 5).toFixed(2) // subtle ±2.5deg
      const ry = ((nx - 0.5) * 5).toFixed(2)

      target.style.setProperty('--sp-mx', `${(nx * 100).toFixed(1)}%`)
      target.style.setProperty('--sp-my', `${(ny * 100).toFixed(1)}%`)
      target.style.setProperty('--sp-rx', `${rx}deg`)
      target.style.setProperty('--sp-ry', `${ry}deg`)
      target.style.setProperty('--sp-glare-o', '1')
    }

    const onLeave = () => {
      resetCard(activeCard)
      activeCard = null
    }

    window.addEventListener('pointermove', onMove, { passive: true })
    document.addEventListener('mouseleave', onLeave)

    return () => {
      resetCard(activeCard)
      window.removeEventListener('pointermove', onMove)
      document.removeEventListener('mouseleave', onLeave)
    }
  }, [fxEnabled])

  return null
}
