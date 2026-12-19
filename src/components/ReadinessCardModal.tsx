import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useApp } from '../hooks/AppContext'
import { HERO_THEMES } from '../data/heroThemes'
import { GOALS } from '../data/mockData'
import { sound } from '../utils/sound'

export default function ReadinessCardModal({ onClose }: { onClose: () => void }) {
  const { profile, auth, progress, gamification, practice, heroTheme } = useApp()
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const hero = HERO_THEMES.find((h) => h.id === heroTheme) || HERO_THEMES[0]
  const goalId = progress?.goalId || profile?.currentGoalId || 'backend-developer'
  const goalTitle = GOALS.find((g) => g.id === goalId)?.title || 'Backend Developer'
  const name = profile?.name || auth?.name || 'SmartPrep Engineer'
  const handle = `@${auth?.username || 'engineer'}`
  const pct = progress?.overallPercent || 0
  const streak = Math.max(progress?.streak || 0, gamification?.streak || 0)
  const solved = practice.filter((p) => String(p.status || '').toUpperCase() === 'DONE').length
  const xp = (gamification?.xp || 0) + streak * 10 + Math.round((progress?.weeklyHours || 0) * 20)
  const topSkills = (progress?.masteredTopics || []).slice(0, 4)

  function downloadPngCard() {
    sound.playSuccess()
    const canvas = document.createElement('canvas')
    canvas.width = 960
    canvas.height = 520
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    // Deep hero-accented background
    const grad = ctx.createLinearGradient(0, 0, 960, 520)
    grad.addColorStop(0, '#070b12')
    grad.addColorStop(0.55, '#0f172a')
    grad.addColorStop(1, hero.accent || '#10b981')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, 960, 520)

    // Subtle card border
    ctx.strokeStyle = 'rgba(255,255,255,0.2)'
    ctx.lineWidth = 3
    ctx.strokeRect(24, 24, 912, 472)

    ctx.fillStyle = hero.accent || '#10b981'
    ctx.font = 'bold 18px monospace'
    ctx.fillText('SMARTPREP // VERIFIED CAREER READINESS CARD', 56, 76)

    ctx.fillStyle = '#f8fafc'
    ctx.font = 'bold 46px system-ui, sans-serif'
    ctx.fillText(name, 56, 140)

    ctx.fillStyle = '#94a3b8'
    ctx.font = '22px monospace'
    ctx.fillText(`${handle}  ·  ${goalTitle} Track`, 56, 178)

    const stats = [
      { label: 'ROADMAP MASTERY', val: `${pct}%` },
      { label: 'ACTIVE STREAK', val: `${streak} days` },
      { label: 'PROBLEMS SOLVED', val: `${solved}` },
      { label: 'CAREER XP', val: `${xp} XP` },
    ]

    stats.forEach((s, idx) => {
      const x = 56 + idx * 218
      ctx.fillStyle = 'rgba(15, 23, 42, 0.78)'
      ctx.fillRect(x, 230, 198, 120)
      ctx.strokeStyle = 'rgba(255,255,255,0.16)'
      ctx.lineWidth = 1.5
      ctx.strokeRect(x, 230, 198, 120)

      ctx.fillStyle = hero.accent || '#10b981'
      ctx.font = 'bold 34px monospace'
      ctx.fillText(s.val, x + 20, 288)

      ctx.fillStyle = '#cbd5e1'
      ctx.font = 'bold 13px monospace'
      ctx.fillText(s.label, x + 20, 324)
    })

    ctx.fillStyle = '#e2e8f0'
    ctx.font = '18px system-ui, sans-serif'
    const skillsLine = topSkills.length > 0 ? `Verified skills: ${topSkills.join(' • ')}` : `Active focus: ${goalTitle} engineering roadmap`
    ctx.fillText(skillsLine.slice(0, 82), 56, 412)

    ctx.fillStyle = '#94a3b8'
    ctx.font = '16px monospace'
    ctx.fillText('smartprep-jet.vercel.app', 56, 458)

    const link = document.createElement('a')
    link.download = `smartprep-readiness-${auth?.username || 'card'}.png`
    link.href = canvas.toDataURL('image/png')
    link.click()
  }

  function copySummary() {
    sound.playPop()
    const summary = `🚀 My SmartPrep ${goalTitle} Readiness: ${pct}% roadmap mastery · ${streak}-day streak · ${solved} problems solved · ${xp} XP! Preparing consistently at https://smartprep-jet.vercel.app`
    navigator.clipboard?.writeText(summary).catch(() => {})
    setCopied(true)
    setTimeout(() => setCopied(false), 1800)
  }

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Developer Readiness Card"
      className="fixed inset-0 z-[999] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="sp-card sp-spatial-sheet w-full max-w-lg p-5 flex flex-col gap-4 border border-[var(--border-bright)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div>
            <div className="mono text-[10.5px] font-bold uppercase tracking-wider text-[var(--primary)]">
              Portfolio & LinkedIn Badge
            </div>
            <h2 className="font-display text-lg font-bold text-[var(--on-surface)] m-0">
              Developer Readiness Card
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-[var(--surface-mid)] border border-[var(--border)] flex items-center justify-center text-[var(--on-surface-dim)] cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>

        {/* Visual Card Preview */}
        <div
          className="rounded-2xl p-5 border border-[var(--border-bright)] relative overflow-hidden"
          style={{
            background: `linear-gradient(135deg, rgba(10,15,26,0.96) 0%, color-mix(in srgb, var(--primary) 24%, #0b1120) 100%)`,
          }}
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="mono text-[10px] font-bold tracking-widest text-[var(--primary)]">
                SMARTPREP // VERIFIED READINESS
              </div>
              <div className="font-display text-2xl font-extrabold text-white mt-1">{name}</div>
              <div className="mono text-xs text-slate-300 mt-0.5">
                {handle} · {goalTitle}
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-full text-[10.5px] mono font-bold bg-[var(--primary-bg)] text-[var(--primary)] border border-[var(--border-bright)]">
              {hero.name} Edition
            </span>
          </div>

          <div className="grid grid-cols-4 gap-2 my-4">
            {[
              ['Mastery', `${pct}%`],
              ['Streak', `${streak}d`],
              ['Solved', `${solved}`],
              ['Total XP', `${xp}`],
            ].map(([k, v]) => (
              <div key={k} className="p-2.5 rounded-xl bg-black/35 border border-white/10 text-center">
                <div className="mono text-base font-extrabold text-[var(--primary)]">{v}</div>
                <div className="text-[10px] text-slate-300 mt-0.5">{k}</div>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between text-[11px] text-slate-300 pt-2 border-t border-white/10">
            <span className="truncate">
              {topSkills.length > 0 ? `Skills: ${topSkills.slice(0, 3).join(' · ')}` : `Track: ${goalTitle}`}
            </span>
            <span className="mono text-[10px] text-[var(--primary)] shrink-0">smartprep-jet.vercel.app</span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={copySummary}
            className="sp-btn-secondary py-2.5 text-xs font-semibold inline-flex items-center justify-center gap-1.5"
          >
            <span className="material-symbols-outlined text-[16px]">{copied ? 'check' : 'content_copy'}</span>
            <span>{copied ? 'Copied Share Text!' : 'Copy LinkedIn / Resume Text'}</span>
          </button>
          <button
            type="button"
            onClick={downloadPngCard}
            className="sp-btn-primary py-2.5 text-xs font-semibold inline-flex items-center justify-center gap-1.5"
          >
            <span className="material-symbols-outlined text-[16px]">download</span>
            <span>Download PNG Badge</span>
          </button>
        </div>
      </div>
    </div>,
    document.body
  )
}
