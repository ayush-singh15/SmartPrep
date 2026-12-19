import { useEffect, useRef } from 'react'
import { useApp } from '../hooks/AppContext'
import type { HeroThemeId } from '../data/heroThemes'

interface WebBurst {
  kind: 'spiderman'
  x: number
  y: number
  originX: number
  originY: number
  t: number
  duration: number
  angleOffset: number
}

interface BranchBurst {
  kind: 'loki'
  x: number
  y: number
  t: number
  duration: number
  branches: Array<{ angle: number; len: number; bend: number; gold: boolean }>
}

interface ArcBurst {
  kind: 'ironman'
  x: number
  y: number
  originX: number
  originY: number
  t: number
  duration: number
}

interface ThorBurst {
  kind: 'thor'
  x: number
  y: number
  originX: number
  originY: number
  t: number
  duration: number
  bolts: Array<Array<{ x: number; y: number }>>
}

interface DoomBurst {
  kind: 'doom'
  x: number
  y: number
  t: number
  duration: number
}

interface ShieldBurst {
  kind: 'captain'
  x: number
  y: number
  originX: number
  originY: number
  t: number
  duration: number
}

interface KineticBurst {
  kind: 'panther'
  x: number
  y: number
  t: number
  duration: number
  slashAngle: number
  sparks: Array<{ angle: number; dist: number }>
}

interface GenericHeroBurst {
  kind: 'moonknight' | 'wanda' | 'blackwidow' | 'hawkeye' | 'antman' | 'batman' | 'superman' | 'wonderwoman'
  x: number
  y: number
  originX: number
  originY: number
  t: number
  duration: number
  seed: number
}

type FxBurst =
  | WebBurst
  | BranchBurst
  | ArcBurst
  | ThorBurst
  | DoomBurst
  | ShieldBurst
  | KineticBurst
  | GenericHeroBurst

function buildBolt(x: number, y: number, angle: number, length: number, segments = 6) {
  const pts = [{ x, y }]
  let cx = x
  let cy = y
  const step = length / segments
  for (let i = 1; i <= segments; i++) {
    const jitter = (Math.random() - 0.5) * 22
    const perp = angle + Math.PI / 2
    cx += Math.cos(angle) * step + Math.cos(perp) * jitter
    cy += Math.sin(angle) * step + Math.sin(perp) * jitter
    pts.push({ x: cx, y: cy })
  }
  return pts
}

function drawVibraniumShield(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, spin: number, alpha: number) {
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.translate(x, y)
  ctx.rotate(spin)

  // Outer crimson ring
  ctx.fillStyle = '#dc2626'
  ctx.beginPath()
  ctx.arc(0, 0, r, 0, Math.PI * 2)
  ctx.fill()

  // Silver ring
  ctx.fillStyle = '#e2e8f0'
  ctx.beginPath()
  ctx.arc(0, 0, r * 0.76, 0, Math.PI * 2)
  ctx.fill()

  // Inner crimson ring
  ctx.fillStyle = '#dc2626'
  ctx.beginPath()
  ctx.arc(0, 0, r * 0.56, 0, Math.PI * 2)
  ctx.fill()

  // Cobalt center
  ctx.fillStyle = '#1d4ed8'
  ctx.beginPath()
  ctx.arc(0, 0, r * 0.36, 0, Math.PI * 2)
  ctx.fill()

  // 5-point star
  ctx.fillStyle = '#f8fafc'
  ctx.beginPath()
  for (let i = 0; i < 5; i++) {
    const outerA = (i * 2 * Math.PI) / 5 - Math.PI / 2
    const innerA = outerA + Math.PI / 5
    const ox = Math.cos(outerA) * r * 0.28
    const oy = Math.sin(outerA) * r * 0.28
    const ix = Math.cos(innerA) * r * 0.12
    const iy = Math.sin(innerA) * r * 0.12
    if (i === 0) ctx.moveTo(ox, oy)
    else ctx.lineTo(ox, oy)
    ctx.lineTo(ix, iy)
  }
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

function drawMjolnir(ctx: CanvasRenderingContext2D, x: number, y: number, spin: number, scale: number, alpha: number) {
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.translate(x, y)
  ctx.rotate(spin)
  ctx.scale(scale, scale)

  // Electric aura
  ctx.shadowColor = '#38bdf8'
  ctx.shadowBlur = 14

  // Leather-wrapped handle
  ctx.fillStyle = '#92400e'
  ctx.fillRect(-2.5, 4, 5, 16)
  ctx.fillStyle = '#cbd5e1'
  ctx.fillRect(-3.5, 19, 7, 3)

  // Forged Uru hammer head
  ctx.fillStyle = '#cbd5e1'
  ctx.strokeStyle = '#38bdf8'
  ctx.lineWidth = 1.4
  ctx.beginPath()
  ctx.roundRect(-12, -10, 24, 14, 3)
  ctx.fill()
  ctx.stroke()

  // Center lightning inlay
  ctx.fillStyle = '#38bdf8'
  ctx.fillRect(-5, -4, 10, 2.2)
  ctx.restore()
}

function HeroCursorSvg({ hero }: { hero: HeroThemeId }) {
  if (hero === 'spiderman') {
    return (
      <svg viewBox="0 0 28 28" width="28" height="28" fill="none">
        <circle cx="14" cy="14" r="10" stroke="#ef4444" strokeWidth="1.5" strokeDasharray="4 3" />
        <circle cx="14" cy="14" r="3" fill="#ffffff" stroke="#2563eb" strokeWidth="1.2" />
        <path d="M14 1V6 M14 22V27 M1 14H6 M22 14H27" stroke="#ef4444" strokeWidth="1.4" strokeLinecap="round" />
      </svg>
    )
  }
  if (hero === 'thor') {
    return (
      <svg viewBox="0 0 32 32" width="30" height="30" fill="none" style={{ filter: 'drop-shadow(0 0 6px rgba(56,189,248,0.65))' }}>
        <rect x="7" y="4" width="18" height="11" rx="2.5" fill="#cbd5e1" stroke="#38bdf8" strokeWidth="1.6" />
        <rect x="14" y="15" width="4" height="12" rx="1" fill="#b45309" />
        <rect x="12.5" y="26" width="7" height="2.5" rx="1" fill="#e2e8f0" />
        <path d="M12 9.5H20" stroke="#38bdf8" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    )
  }
  if (hero === 'captain') {
    return (
      <svg viewBox="0 0 28 28" width="26" height="26" fill="none">
        <circle cx="14" cy="14" r="12" fill="#dc2626" />
        <circle cx="14" cy="14" r="9.2" fill="#e2e8f0" />
        <circle cx="14" cy="14" r="6.6" fill="#dc2626" />
        <circle cx="14" cy="14" r="4.3" fill="#1d4ed8" />
        <path d="M14 10.6L15 13H17.4L15.5 14.4L16.2 16.8L14 15.3L11.8 16.8L12.5 14.4L10.6 13H13Z" fill="#ffffff" />
      </svg>
    )
  }
  if (hero === 'moonknight') {
    return (
      <svg viewBox="0 0 28 28" width="28" height="28" fill="none" style={{ filter: 'drop-shadow(0 0 6px rgba(226,232,240,0.7))' }}>
        <path d="M19 5C12.5 5.5 8 10 8 14.5C8 19.5 12.5 23 19 23.5C15 21 13.5 17.8 13.5 14.5C13.5 11.2 15 7.8 19 5Z" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1.2" />
      </svg>
    )
  }
  if (hero === 'wanda') {
    return (
      <svg viewBox="0 0 28 28" width="28" height="28" fill="none" style={{ filter: 'drop-shadow(0 0 7px rgba(244,63,94,0.8))' }}>
        <path d="M5 19L9 8L14 13L19 8L23 19L19 17L14 21L9 17Z" fill="#f43f5e" stroke="#fda4af" strokeWidth="1.2" strokeLinejoin="round" />
      </svg>
    )
  }
  if (hero === 'blackwidow') {
    return (
      <svg viewBox="0 0 28 28" width="26" height="26" fill="none" style={{ filter: 'drop-shadow(0 0 6px rgba(225,29,72,0.75))' }}>
        <path d="M8 5H20L15.5 14L20 23H8L12.5 14Z" fill="#e11d48" stroke="#fda4af" strokeWidth="1.2" strokeLinejoin="round" />
      </svg>
    )
  }
  if (hero === 'hawkeye') {
    return (
      <svg viewBox="0 0 28 28" width="28" height="28" fill="none">
        <circle cx="14" cy="14" r="9" stroke="#8b5cf6" strokeWidth="1.5" />
        <circle cx="14" cy="14" r="4" stroke="#c4b5fd" strokeWidth="1.3" />
        <path d="M14 2V8 M14 20V26 M2 14H8 M20 14H26" stroke="#a78bfa" strokeWidth="1.4" strokeLinecap="round" />
      </svg>
    )
  }
  if (hero === 'antman') {
    return (
      <svg viewBox="0 0 28 28" width="26" height="26" fill="none">
        <circle cx="14" cy="14" r="10" stroke="#ef4444" strokeWidth="1.5" strokeDasharray="3 3" />
        <circle cx="14" cy="14" r="5" stroke="#22d3ee" strokeWidth="1.5" />
        <circle cx="14" cy="14" r="2" fill="#22d3ee" />
      </svg>
    )
  }
  if (hero === 'batman') {
    return (
      <svg viewBox="0 0 32 28" width="28" height="26" fill="none" style={{ filter: 'drop-shadow(0 0 6px rgba(245,158,11,0.65))' }}>
        <path d="M2 14C6 11 9 11 11 13L13 7L16 11L19 7L21 13C23 11 26 11 30 14C26 15 23 17 21 20C19 18 17.5 18 16 21C14.5 18 13 18 11 20C9 17 6 15 2 14Z" fill="#f59e0b" />
      </svg>
    )
  }
  if (hero === 'superman') {
    return (
      <svg viewBox="0 0 28 28" width="28" height="28" fill="none" style={{ filter: 'drop-shadow(0 0 6px rgba(37,99,235,0.7))' }}>
        <path d="M7 6H21L24 11L14 24L4 11Z" fill="#dc2626" stroke="#facc15" strokeWidth="1.8" strokeLinejoin="round" />
      </svg>
    )
  }
  if (hero === 'wonderwoman') {
    return (
      <svg viewBox="0 0 28 28" width="28" height="28" fill="none" style={{ filter: 'drop-shadow(0 0 7px rgba(251,191,36,0.8))' }}>
        <path d="M4 17L14 6L24 17L20 19L14 13L8 19Z" fill="#fbbf24" stroke="#fef08a" strokeWidth="1.1" strokeLinejoin="round" />
        <circle cx="14" cy="11.5" r="2" fill="#e11d48" />
      </svg>
    )
  }
  if (hero === 'doom') {
    return (
      <svg viewBox="0 0 28 28" width="28" height="28" fill="none" style={{ filter: 'drop-shadow(0 0 6px rgba(16,185,129,0.6))' }}>
        {/* Stylized forged iron mask silhouette */}
        <path d="M14 3L22 7V15C22 20 18.5 23.5 14 25C9.5 23.5 6 20 6 15V7L14 3Z" fill="#1e2422" stroke="#10b981" strokeWidth="1.6" />
        <path d="M9.5 12L12.5 13L9.5 14Z M18.5 12L15.5 13L18.5 14Z" fill="#34d399" />
        <path d="M10.5 18.5H17.5 M11.5 20.5H16.5" stroke="#d4af37" strokeWidth="1.3" strokeLinecap="round" />
      </svg>
    )
  }
  if (hero === 'ironman') {
    return (
      <svg viewBox="0 0 28 28" width="28" height="28" fill="none" className="sp-spin-slow">
        <circle cx="14" cy="14" r="11" stroke="#38bdf8" strokeWidth="1.4" strokeDasharray="5 3" />
        <circle cx="14" cy="14" r="6" stroke="#fbbf24" strokeWidth="1.4" />
        <circle cx="14" cy="14" r="2.6" fill="#bae6fd" />
      </svg>
    )
  }
  if (hero === 'loki') {
    return (
      <svg viewBox="0 0 28 28" width="28" height="28" fill="none" style={{ filter: 'drop-shadow(0 0 5px rgba(234,179,8,0.6))' }}>
        <path d="M9 17C5 14 4 9 6 4C6 8 7.5 11 11 13Z M19 17C23 14 24 9 22 4C22 8 20.5 11 17 13Z" fill="#eab308" />
        <path d="M8 17L14 14L20 17L18 20L14 18L10 20Z" fill="#facc15" />
        <circle cx="14" cy="21" r="2.2" fill="#22c55e" />
      </svg>
    )
  }
  // Black Panther
  return (
    <svg viewBox="0 0 28 28" width="28" height="28" fill="none" style={{ filter: 'drop-shadow(0 0 6px rgba(168,85,247,0.7))' }}>
      <path d="M8 6L11 22 M14 4L14 24 M20 6L17 22" stroke="#c084fc" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="14" cy="14" r="3" fill="#e879f9" fillOpacity="0.65" />
    </svg>
  )
}

export default function AvengerFXLayer() {
  const { heroTheme, fxEnabled } = useApp()
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const reticleRef = useRef<HTMLDivElement | null>(null)
  const burstsRef = useRef<FxBurst[]>([])
  const pointerRef = useRef<{ x: number; y: number; active: boolean }>({ x: -100, y: -100, active: false })
  const rafRef = useRef<number | null>(null)
  const themeRef = useRef<HeroThemeId>(heroTheme)
  const mountedThemeRef = useRef<HeroThemeId>(heroTheme)
  themeRef.current = heroTheme

  // Trigger a crisp hero transition burst + gentle mobile haptic when switching hero themes
  useEffect(() => {
    if (mountedThemeRef.current === heroTheme) return
    mountedThemeRef.current = heroTheme
    if (!fxEnabled) return
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try { navigator.vibrate(14) } catch { /* ignore */ }
    }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const cx = window.innerWidth / 2
    const cy = window.innerHeight * 0.36
    window.dispatchEvent(new CustomEvent('sp:hero-burst', { detail: { x: cx, y: cy } }))
  }, [heroTheme, fxEnabled])

  useEffect(() => {
    if (!fxEnabled) {
      burstsRef.current = []
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current)
        rafRef.current = null
      }
      const ctx = canvasRef.current?.getContext('2d')
      if (ctx && canvasRef.current) {
        ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height)
      }
      return
    }

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reducedMotion) return

    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const hasFinePointer = window.matchMedia('(pointer: fine)').matches

    const resize = () => {
      const maxDpr = hasFinePointer ? 1.75 : 1.25
      const dpr = Math.min(window.devicePixelRatio || 1, maxDpr)
      canvas.width = Math.floor(window.innerWidth * dpr)
      canvas.height = Math.floor(window.innerHeight * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()
    window.addEventListener('resize', resize)

    const drawFrame = (now: number) => {
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight)

      const active: FxBurst[] = []

      for (const b of burstsRef.current) {
        const p = (now - b.t) / b.duration
        if (p >= 1) continue
        active.push(b)
        const alpha = Math.max(0, 1 - p)

        if (b.kind === 'spiderman') {
          const shootP = Math.min(1, p * 4.2)
          const tipX = b.originX + (b.x - b.originX) * shootP
          const tipY = b.originY + (b.y - b.originY) * shootP
          const strandAlpha = Math.max(0, 1 - p * 1.35)

          ctx.save()
          ctx.strokeStyle = `rgba(248, 250, 252, ${0.85 * strandAlpha})`
          ctx.lineWidth = 1.6
          ctx.beginPath()
          ctx.moveTo(b.originX, b.originY)
          ctx.lineTo(tipX, tipY)
          ctx.stroke()

          ctx.strokeStyle = `rgba(239, 68, 68, ${0.5 * strandAlpha})`
          ctx.lineWidth = 0.9
          ctx.beginPath()
          ctx.moveTo(b.originX + 6, b.originY)
          ctx.lineTo(tipX, tipY)
          ctx.stroke()

          if (shootP >= 0.75) {
            const netP = Math.min(1, (p - 0.14) / 0.86)
            const radius = 14 + netP * 44
            const spokes = 8
            ctx.strokeStyle = `rgba(241, 245, 249, ${0.75 * alpha})`
            ctx.lineWidth = 1.15
            for (let i = 0; i < spokes; i++) {
              const a = b.angleOffset + (i * Math.PI * 2) / spokes
              ctx.beginPath()
              ctx.moveTo(b.x, b.y)
              ctx.lineTo(b.x + Math.cos(a) * radius, b.y + Math.sin(a) * radius)
              ctx.stroke()
            }
            for (const frac of [0.38, 0.7, 0.96]) {
              const r = radius * frac
              ctx.beginPath()
              for (let i = 0; i <= spokes; i++) {
                const a = b.angleOffset + (i * Math.PI * 2) / spokes
                const px = b.x + Math.cos(a) * r
                const py = b.y + Math.sin(a) * r
                if (i === 0) ctx.moveTo(px, py)
                else ctx.lineTo(px, py)
              }
              ctx.stroke()
            }
          }
          ctx.restore()
        } else if (b.kind === 'loki') {
          ctx.save()
          ctx.lineCap = 'round'
          for (const br of b.branches) {
            const curLen = br.len * Math.min(1, p * 2.2)
            const midX = b.x + Math.cos(br.angle + br.bend) * (curLen * 0.55)
            const midY = b.y + Math.sin(br.angle + br.bend) * (curLen * 0.55)
            const endX = b.x + Math.cos(br.angle) * curLen
            const endY = b.y + Math.sin(br.angle) * curLen
            ctx.strokeStyle = br.gold
              ? `rgba(250, 204, 21, ${0.88 * alpha})`
              : `rgba(34, 197, 94, ${0.92 * alpha})`
            ctx.lineWidth = br.gold ? 1.9 : 2.3
            ctx.beginPath()
            ctx.moveTo(b.x, b.y)
            ctx.quadraticCurveTo(midX, midY, endX, endY)
            ctx.stroke()
          }
          ctx.restore()
        } else if (b.kind === 'ironman') {
          // Dual repulsor beams from bottom corners + cyan Arc-Reactor HUD lock-on
          const beamAlpha = Math.max(0, 1 - p * 2.6)
          if (beamAlpha > 0) {
            ctx.save()
            ctx.strokeStyle = `rgba(56, 189, 248, ${0.85 * beamAlpha})`
            ctx.lineWidth = 2.4
            ctx.beginPath()
            ctx.moveTo(b.originX, b.originY)
            ctx.lineTo(b.x, b.y)
            ctx.stroke()

            ctx.strokeStyle = `rgba(251, 191, 36, ${0.55 * beamAlpha})`
            ctx.lineWidth = 5
            ctx.stroke()
            ctx.restore()
          }

          const r1 = 10 + p * 46
          const r2 = 6 + p * 28
          ctx.save()
          ctx.strokeStyle = `rgba(56, 189, 248, ${0.9 * alpha})`
          ctx.lineWidth = 2
          ctx.beginPath()
          ctx.arc(b.x, b.y, r1, 0, Math.PI * 2)
          ctx.stroke()

          ctx.strokeStyle = `rgba(251, 191, 36, ${0.82 * alpha})`
          ctx.lineWidth = 1.5
          ctx.setLineDash([6, 6])
          ctx.beginPath()
          ctx.arc(b.x, b.y, r2, p * 3.5, p * 3.5 + Math.PI * 2)
          ctx.stroke()
          ctx.restore()
        } else if (b.kind === 'thor') {
          // Spinning Mjolnir hammer thrown from edge to click point + thunder impact
          const flightP = Math.min(1, p * 2.3)
          const ease = 1 - Math.pow(1 - flightP, 3)
          const hx = b.originX + (b.x - b.originX) * ease
          const hy = b.originY + (b.y - b.originY) * ease
          drawMjolnir(ctx, hx, hy, p * 18, 0.95, Math.min(1, alpha * 1.4))

          if (flightP >= 0.72) {
            const boltAlpha = Math.max(0, 1 - (p - 0.3) / 0.7)
            ctx.save()
            ctx.lineCap = 'round'
            ctx.lineJoin = 'round'
            for (const bolt of b.bolts) {
              ctx.strokeStyle = `rgba(186, 230, 253, ${0.95 * boltAlpha})`
              ctx.lineWidth = 2.2
              ctx.beginPath()
              bolt.forEach((pt, idx) => {
                if (idx === 0) ctx.moveTo(pt.x, pt.y)
                else ctx.lineTo(pt.x, pt.y)
              })
              ctx.stroke()

              ctx.strokeStyle = `rgba(56, 189, 248, ${0.65 * boltAlpha})`
              ctx.lineWidth = 5
              ctx.stroke()
            }
            ctx.restore()
          }
        } else if (b.kind === 'doom') {
          // Rotating forged emerald & antique-gold arcane magic circle + double hexagram
          const r = 14 + p * 44
          ctx.save()
          ctx.translate(b.x, b.y)
          ctx.rotate(p * 1.8)
          ctx.strokeStyle = `rgba(16, 185, 129, ${0.92 * alpha})`
          ctx.lineWidth = 2
          ctx.beginPath()
          for (let i = 0; i <= 6; i++) {
            const a = (i * Math.PI) / 3
            const px = Math.cos(a) * r
            const py = Math.sin(a) * r
            if (i === 0) ctx.moveTo(px, py)
            else ctx.lineTo(px, py)
          }
          ctx.stroke()

          // Counter-rotating inner rune ring
          ctx.rotate(-p * 3.2)
          ctx.strokeStyle = `rgba(212, 175, 55, ${0.88 * alpha})`
          ctx.lineWidth = 1.5
          ctx.setLineDash([4, 4])
          ctx.beginPath()
          ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2)
          ctx.stroke()

          ctx.setLineDash([])
          ctx.beginPath()
          for (let i = 0; i <= 3; i++) {
            const a = (i * Math.PI * 2) / 3
            const px = Math.cos(a) * r * 0.62
            const py = Math.sin(a) * r * 0.62
            if (i === 0) ctx.moveTo(px, py)
            else ctx.lineTo(px, py)
          }
          ctx.stroke()
          ctx.restore()
        } else if (b.kind === 'captain') {
          // Steady upright Vibranium shield glide + crimson-silver-blue shockwave (no spinning)
          const flightP = Math.min(1, p * 2.2)
          const sx = b.originX + (b.x - b.originX) * flightP
          const sy = b.originY + (b.y - b.originY) * flightP
          drawVibraniumShield(ctx, sx, sy, 13, 0, Math.min(1, alpha * 1.35))

          if (flightP >= 0.75) {
            const ringP = (p - 0.32) / 0.68
            const r = 12 + Math.max(0, ringP) * 44
            ctx.save()
            ctx.strokeStyle = `rgba(239, 68, 68, ${0.85 * alpha})`
            ctx.lineWidth = 3
            ctx.beginPath()
            ctx.arc(b.x, b.y, r, 0, Math.PI * 2)
            ctx.stroke()

            ctx.strokeStyle = `rgba(248, 250, 252, ${0.75 * alpha})`
            ctx.lineWidth = 2
            ctx.beginPath()
            ctx.arc(b.x, b.y, r * 0.72, 0, Math.PI * 2)
            ctx.stroke()

            ctx.strokeStyle = `rgba(59, 130, 246, ${0.85 * alpha})`
            ctx.lineWidth = 2.2
            ctx.beginPath()
            ctx.arc(b.x, b.y, r * 0.45, 0, Math.PI * 2)
            ctx.stroke()
            ctx.restore()
          }
        } else if (b.kind === 'moonknight') {
          // Silver crescent moon slash & lunar halo
          const r = 14 + p * 44
          ctx.save()
          ctx.translate(b.x, b.y)
          ctx.rotate(b.seed + p * 1.2)
          ctx.strokeStyle = `rgba(248, 250, 252, ${0.92 * alpha})`
          ctx.lineWidth = 3
          ctx.beginPath()
          ctx.arc(0, 0, r, -0.9, 1.3)
          ctx.stroke()
          ctx.strokeStyle = `rgba(147, 197, 253, ${0.55 * alpha})`
          ctx.lineWidth = 1.6
          ctx.beginPath()
          ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2)
          ctx.stroke()
          ctx.restore()
        } else if (b.kind === 'wanda') {
          // Hypnotic ruby-rose Chaos Magic hex wisps
          ctx.save()
          for (let i = 0; i < 5; i++) {
            const a = b.seed + (i * Math.PI * 2) / 5 + p * 2.2
            const r = 12 + p * 46
            ctx.strokeStyle = i % 2 === 0 ? `rgba(244, 63, 94, ${0.9 * alpha})` : `rgba(236, 72, 153, ${0.85 * alpha})`
            ctx.lineWidth = 2.4
            ctx.beginPath()
            ctx.arc(b.x, b.y, r * (0.55 + (i % 3) * 0.2), a, a + 1.2)
            ctx.stroke()
          }
          ctx.restore()
        } else if (b.kind === 'blackwidow') {
          // Scarlet hourglass flash + dual Widow's Bite cyan electric rings
          const r = 10 + p * 42
          ctx.save()
          ctx.strokeStyle = `rgba(225, 29, 72, ${0.9 * alpha})`
          ctx.lineWidth = 2.4
          ctx.beginPath()
          ctx.moveTo(b.x - r * 0.45, b.y - r * 0.6)
          ctx.lineTo(b.x + r * 0.45, b.y - r * 0.6)
          ctx.lineTo(b.x - r * 0.45, b.y + r * 0.6)
          ctx.lineTo(b.x + r * 0.45, b.y + r * 0.6)
          ctx.closePath()
          ctx.stroke()
          ctx.strokeStyle = `rgba(56, 189, 248, ${0.85 * alpha})`
          ctx.lineWidth = 1.8
          ctx.beginPath()
          ctx.arc(b.x, b.y, r, 0, Math.PI * 2)
          ctx.stroke()
          ctx.restore()
        } else if (b.kind === 'hawkeye') {
          // High-velocity violet arrow streak + bullseye ring
          const flightP = Math.min(1, p * 3.5)
          const tipX = b.originX + (b.x - b.originX) * flightP
          const tipY = b.originY + (b.y - b.originY) * flightP
          ctx.save()
          ctx.strokeStyle = `rgba(167, 139, 250, ${0.9 * alpha})`
          ctx.lineWidth = 2.2
          ctx.beginPath()
          ctx.moveTo(b.originX + (tipX - b.originX) * 0.4, b.originY + (tipY - b.originY) * 0.4)
          ctx.lineTo(tipX, tipY)
          ctx.stroke()
          const r = 8 + p * 36
          ctx.strokeStyle = `rgba(139, 92, 246, ${0.85 * alpha})`
          ctx.beginPath()
          ctx.arc(b.x, b.y, r, 0, Math.PI * 2)
          ctx.stroke()
          ctx.restore()
        } else if (b.kind === 'antman') {
          // Pym Particle shrink-then-expand quantum crimson & cyan rings
          const r1 = 10 + p * 48
          const r2 = Math.max(4, 34 * (1 - p))
          ctx.save()
          ctx.strokeStyle = `rgba(34, 211, 238, ${0.9 * alpha})`
          ctx.lineWidth = 2.2
          ctx.beginPath()
          ctx.arc(b.x, b.y, r1, 0, Math.PI * 2)
          ctx.stroke()
          ctx.strokeStyle = `rgba(239, 68, 68, ${0.85 * alpha})`
          ctx.lineWidth = 2
          ctx.beginPath()
          ctx.arc(b.x, b.y, r2, 0, Math.PI * 2)
          ctx.stroke()
          ctx.restore()
        } else if (b.kind === 'batman') {
          // Gotham amber sonar pulse & batarang arc
          const r = 12 + p * 48
          ctx.save()
          ctx.strokeStyle = `rgba(245, 158, 11, ${0.9 * alpha})`
          ctx.lineWidth = 2.4
          ctx.setLineDash([8, 6])
          ctx.beginPath()
          ctx.arc(b.x, b.y, r, b.seed, b.seed + Math.PI * 2)
          ctx.stroke()
          ctx.setLineDash([])
          ctx.strokeStyle = `rgba(148, 163, 184, ${0.7 * alpha})`
          ctx.lineWidth = 1.6
          ctx.beginPath()
          ctx.arc(b.x, b.y, r * 0.55, 0, Math.PI * 2)
          ctx.stroke()
          ctx.restore()
        } else if (b.kind === 'superman') {
          // Solar gold & crimson sonic shockwave
          const r = 12 + p * 52
          ctx.save()
          ctx.strokeStyle = `rgba(37, 99, 235, ${0.88 * alpha})`
          ctx.lineWidth = 3
          ctx.beginPath()
          ctx.arc(b.x, b.y, r, 0, Math.PI * 2)
          ctx.stroke()
          ctx.strokeStyle = `rgba(250, 204, 21, ${0.9 * alpha})`
          ctx.lineWidth = 2
          ctx.beginPath()
          ctx.arc(b.x, b.y, r * 0.65, 0, Math.PI * 2)
          ctx.stroke()
          ctx.strokeStyle = `rgba(220, 38, 38, ${0.85 * alpha})`
          ctx.lineWidth = 2
          ctx.beginPath()
          ctx.arc(b.x, b.y, r * 0.35, 0, Math.PI * 2)
          ctx.stroke()
          ctx.restore()
        } else if (b.kind === 'wonderwoman') {
          // Luminous Golden Lasso of Truth ribbon spiral + rose-crimson gleam
          const r = 12 + p * 48
          ctx.save()
          ctx.strokeStyle = `rgba(251, 191, 36, ${0.95 * alpha})`
          ctx.lineWidth = 2.8
          ctx.beginPath()
          ctx.arc(b.x, b.y, r, p * 2, p * 2 + Math.PI * 1.65)
          ctx.stroke()
          ctx.strokeStyle = `rgba(225, 29, 72, ${0.85 * alpha})`
          ctx.lineWidth = 2
          ctx.beginPath()
          ctx.arc(b.x, b.y, r * 0.68, -p * 2.5, -p * 2.5 + Math.PI * 1.4)
          ctx.stroke()
          ctx.restore()
        } else if (b.kind === 'panther') {
          // Triple kinetic violet claw slash arcs + Vibranium shockwave
          const r = 10 + p * 52
          ctx.save()
          ctx.strokeStyle = `rgba(192, 132, 252, ${0.9 * alpha})`
          ctx.lineWidth = 2.6
          ctx.beginPath()
          ctx.arc(b.x, b.y, r, 0, Math.PI * 2)
          ctx.stroke()

          // Triple Vibranium claw slashes
          ctx.translate(b.x, b.y)
          ctx.rotate(b.slashAngle)
          const slashLen = 36 * Math.min(1, p * 3)
          ctx.strokeStyle = `rgba(232, 121, 249, ${0.95 * alpha})`
          ctx.lineWidth = 2.4
          ctx.lineCap = 'round'
          for (const offset of [-10, 0, 10]) {
            ctx.beginPath()
            ctx.moveTo(-slashLen * 0.5, offset)
            ctx.quadraticCurveTo(0, offset - 5, slashLen * 0.5, offset)
            ctx.stroke()
          }
          ctx.restore()

          ctx.save()
          ctx.fillStyle = `rgba(232, 121, 249, ${0.9 * alpha})`
          for (const sp of b.sparks) {
            const d = sp.dist * p
            ctx.beginPath()
            ctx.arc(b.x + Math.cos(sp.angle) * d, b.y + Math.sin(sp.angle) * d, 2.2 * alpha, 0, Math.PI * 2)
            ctx.fill()
          }
          ctx.restore()
        }
      }

      burstsRef.current = active
      if (active.length > 0) {
        rafRef.current = requestAnimationFrame(drawFrame)
      } else {
        rafRef.current = null
      }
    }

    const startLoop = () => {
      if (!rafRef.current) {
        rafRef.current = requestAnimationFrame(drawFrame)
      }
    }

    const pointerDownRef = { x: 0, y: 0, t: 0, type: 'mouse', blocked: false }
    const isInteractiveControl = (target: EventTarget | null) => {
      if (!(target instanceof Element)) return false
      return Boolean(
        target.closest(
          'button, a, input, textarea, select, label, header, nav, [role="button"], [role="menu"], [role="menuitem"], [role="dialog"]'
        )
      )
    }

    const triggerBurst = (x: number, y: number) => {
      const now = performance.now()
      const hero = themeRef.current

      if (hero === 'spiderman') {
        const originX = x < window.innerWidth / 2 ? 0 : window.innerWidth
        const originY = window.innerHeight
        burstsRef.current.push({
          kind: 'spiderman',
          x,
          y,
          originX,
          originY,
          t: now,
          duration: 680,
          angleOffset: Math.random() * Math.PI,
        })
      } else if (hero === 'loki') {
        burstsRef.current.push({
          kind: 'loki',
          x,
          y,
          t: now,
          duration: 620,
          branches: Array.from({ length: 6 }, (_, i) => ({
            angle: (i * Math.PI) / 3 + (Math.random() - 0.5) * 0.45,
            len: 30 + Math.random() * 26,
            bend: (Math.random() - 0.5) * 0.7,
            gold: i % 2 === 0,
          })),
        })
      } else if (hero === 'ironman') {
        const originX = x < window.innerWidth / 2 ? 0 : window.innerWidth
        const originY = window.innerHeight
        burstsRef.current.push({ kind: 'ironman', x, y, originX, originY, t: now, duration: 560 })
      } else if (hero === 'thor') {
        const originX = x < window.innerWidth / 2 ? -20 : window.innerWidth + 20
        const originY = Math.max(40, y - 90)
        burstsRef.current.push({
          kind: 'thor',
          x,
          y,
          originX,
          originY,
          t: now,
          duration: 620,
          bolts: Array.from({ length: 4 }, (_, i) =>
            buildBolt(x, y, (i * Math.PI) / 2 + Math.random() * 0.7, 48 + Math.random() * 28)
          ),
        })
      } else if (hero === 'doom') {
        burstsRef.current.push({ kind: 'doom', x, y, t: now, duration: 640 })
      } else if (hero === 'captain') {
        const originX = x < window.innerWidth / 2 ? -20 : window.innerWidth + 20
        const originY = window.innerHeight * 0.75
        burstsRef.current.push({ kind: 'captain', x, y, originX, originY, t: now, duration: 640 })
      } else if (hero === 'panther') {
        burstsRef.current.push({
          kind: 'panther',
          x,
          y,
          t: now,
          duration: 580,
          slashAngle: -0.55 + (Math.random() - 0.5) * 0.6,
          sparks: Array.from({ length: 10 }, (_, i) => ({
            angle: (i * Math.PI * 2) / 10 + Math.random() * 0.3,
            dist: 34 + Math.random() * 28,
          })),
        })
      } else {
        const originX = x < window.innerWidth / 2 ? 0 : window.innerWidth
        const originY = window.innerHeight * 0.75
        burstsRef.current.push({
          kind: hero,
          x,
          y,
          originX,
          originY,
          t: now,
          duration: 600,
          seed: Math.random() * Math.PI * 2,
        })
      }

      if (burstsRef.current.length > 14) {
        burstsRef.current = burstsRef.current.slice(-14)
      }
      startLoop()
    }

    const onPointerDown = (e: PointerEvent) => {
      const blocked = isInteractiveControl(e.target)
      pointerDownRef.x = e.clientX
      pointerDownRef.y = e.clientY
      pointerDownRef.t = performance.now()
      pointerDownRef.type = e.pointerType
      pointerDownRef.blocked = blocked

      // Desktop mouse: crisp immediate feedback on page area (skip nav/buttons)
      if (e.pointerType === 'mouse' && !blocked) {
        triggerBurst(e.clientX, e.clientY)
      }
    }

    const onPointerUp = (e: PointerEvent) => {
      // Touch/pen: ONLY fire on genuine short taps on page content — NEVER on scrolling or tapping UI/nav buttons
      if (e.pointerType === 'mouse' || pointerDownRef.blocked) return
      const dx = Math.abs(e.clientX - pointerDownRef.x)
      const dy = Math.abs(e.clientY - pointerDownRef.y)
      const dt = performance.now() - pointerDownRef.t
      if (dx < 10 && dy < 10 && dt < 320 && !isInteractiveControl(e.target)) {
        triggerBurst(e.clientX, e.clientY)
      }
    }

    let reticleRaf: number | null = null
    const onPointerMove = (e: PointerEvent) => {
      if (!hasFinePointer || e.pointerType !== 'mouse') return
      pointerRef.current = { x: e.clientX, y: e.clientY, active: true }
      if (reticleRaf === null) {
        reticleRaf = requestAnimationFrame(() => {
          reticleRaf = null
          if (reticleRef.current && pointerRef.current.active) {
            const offset =
              themeRef.current === 'spiderman' || themeRef.current === 'ironman' || themeRef.current === 'hawkeye'
                ? 0
                : 18
            reticleRef.current.style.opacity = '0.92'
            reticleRef.current.style.transform = `translate3d(${pointerRef.current.x + offset}px, ${pointerRef.current.y + offset}px, 0)`
          }
        })
      }
    }

    const onPointerLeave = () => {
      pointerRef.current.active = false
      if (reticleRef.current) reticleRef.current.style.opacity = '0'
    }

    const onCustomBurst = (e: Event) => {
      const detail = (e as CustomEvent<{ x: number; y: number }>).detail
      if (detail) triggerBurst(detail.x, detail.y)
    }

    window.addEventListener('pointerdown', onPointerDown, { passive: true })
    window.addEventListener('pointerup', onPointerUp, { passive: true })
    if (hasFinePointer) {
      window.addEventListener('pointermove', onPointerMove, { passive: true })
      document.addEventListener('mouseleave', onPointerLeave)
    }
    window.addEventListener('sp:hero-burst', onCustomBurst)

    return () => {
      window.removeEventListener('resize', resize)
      window.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('pointerup', onPointerUp)
      if (hasFinePointer) {
        window.removeEventListener('pointermove', onPointerMove)
        document.removeEventListener('mouseleave', onPointerLeave)
      }
      window.removeEventListener('sp:hero-burst', onCustomBurst)
      if (reticleRaf !== null) cancelAnimationFrame(reticleRaf)
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current)
        rafRef.current = null
      }
    }
  }, [fxEnabled, heroTheme])

  if (!fxEnabled) return null

  return (
    <>
      <canvas ref={canvasRef} className="sp-fx-canvas" aria-hidden="true" />
      <div
        ref={reticleRef}
        className="sp-spider-reticle"
        style={{ opacity: 0 }}
        aria-hidden="true"
      >
        <HeroCursorSvg hero={heroTheme} />
      </div>
    </>
  )
}
