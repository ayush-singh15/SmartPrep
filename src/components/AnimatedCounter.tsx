import { useEffect, useRef, useState } from 'react'

export default function AnimatedCounter({
  value,
  suffix = '',
  prefix = '',
  decimals = 0,
  durationMs = 520,
}: {
  value: number
  suffix?: string
  prefix?: string
  decimals?: number
  durationMs?: number
}) {
  const target = Number.isFinite(value) ? value : 0
  const [display, setDisplay] = useState(target)
  const prevRef = useRef(target)

  useEffect(() => {
    const from = prevRef.current
    const to = target
    prevRef.current = to
    if (from === to) {
      setDisplay(to)
      return
    }
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setDisplay(to)
      return
    }

    let rafId = 0
    const start = performance.now()
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / durationMs)
      const eased = 1 - Math.pow(1 - t, 3)
      const current = from + (to - from) * eased
      setDisplay(current)
      if (t < 1) {
        rafId = requestAnimationFrame(tick)
      }
    }
    rafId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rafId)
  }, [target, durationMs])

  const formatted = decimals > 0 ? display.toFixed(decimals) : String(Math.round(display))
  return (
    <span>
      {prefix}
      {formatted}
      {suffix}
    </span>
  )
}
