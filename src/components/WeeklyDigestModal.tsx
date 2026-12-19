import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useApp } from '../hooks/AppContext'
import { sound } from '../utils/sound'
import { emitXpToast } from '../utils/viewTransition'

const FREEZE_KEY = 'smartprep_streak_freeze_v1'

export default function WeeklyDigestModal({ onClose }: { onClose: () => void }) {
  const { progress, sessions, practice, gamification, weakAreas } = useApp()
  const [copied, setCopied] = useState(false)
  const [freezesUsed, setFreezesUsed] = useState<number>(() => {
    try {
      return Number(localStorage.getItem(FREEZE_KEY) || 0)
    } catch {
      return 0
    }
  })

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const streak = Math.max(progress?.streak || 0, gamification?.streak || 0)
  const earnedFreezes = Math.max(1, Math.floor(streak / 7) + 1)
  const availableFreezes = Math.max(0, earnedFreezes - freezesUsed)
  const hoursLogged = Number(progress?.weeklyHours || 0)
  const targetHours = Number(progress?.weeklyTarget || 8)
  const solvedCount = practice.filter((p) => String(p.status || '').toUpperCase() === 'DONE').length
  const openWeak = (weakAreas || []).filter((w) => !w.resolved).length

  function useFreeze() {
    if (availableFreezes <= 0) return
    sound.playSuccess()
    const next = freezesUsed + 1
    setFreezesUsed(next)
    try {
      localStorage.setItem(FREEZE_KEY, String(next))
    } catch {
      // ignore
    }
    emitXpToast(0, 'Streak Freeze Armed for 24h!')
  }

  function copyDigest() {
    sound.playPop()
    const text = `SmartPrep Weekly Digest:\n• Hours logged: ${hoursLogged}/${targetHours}h\n• Focus sessions: ${sessions.length}\n• Problems solved: ${solvedCount}\n• Active streak: ${streak} days (${availableFreezes} freeze ready)\n• XP: ${gamification?.xp || 0}\nKeep shipping at https://smartprep-jet.vercel.app`
    navigator.clipboard?.writeText(text).catch(() => {})
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1800)
  }

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Weekly Progress Digest"
      className="fixed inset-0 z-[999] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="sp-card sp-spatial-sheet w-full max-w-lg p-5 sm:p-6 flex flex-col gap-4 border border-[var(--border-bright)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="mono text-[10.5px] font-bold uppercase tracking-wider text-[var(--primary)]">
              Weekly Progress Report & Streak Protection
            </div>
            <h2 className="font-display text-lg font-bold text-[var(--on-surface)] m-0">
              Your Weekly Digest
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

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {[
            ['Hours', `${hoursLogged}/${targetHours}h`],
            ['Sessions', `${sessions.length}`],
            ['Solved', `${solvedCount}`],
            ['Streak', `${streak}d`],
          ].map(([label, val]) => (
            <div key={label} className="p-3 rounded-xl bg-[var(--surface-mid)] border border-[var(--border)] text-center">
              <div className="mono text-lg font-extrabold text-[var(--primary)]">{val}</div>
              <div className="text-[10.5px] text-[var(--on-surface-dim)] mt-0.5">{label}</div>
            </div>
          ))}
        </div>

        <div className="p-4 rounded-xl bg-[var(--surface-mid)]/80 border border-[var(--border-bright)]/60 flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-sky-500/15 border border-sky-400/40 flex items-center justify-center text-sky-400">
              <span className="material-symbols-outlined text-[22px]">ac_unit</span>
            </div>
            <div>
              <div className="text-xs font-bold text-[var(--on-surface)]">
                Streak Freeze Tokens: {availableFreezes} Ready
              </div>
              <div className="text-[11px] text-[var(--on-surface-dim)]">
                Earn +1 freeze every 7 active days. Protects your streak on exam days.
              </div>
            </div>
          </div>
          <button
            type="button"
            disabled={availableFreezes <= 0}
            onClick={useFreeze}
            className="sp-btn-secondary px-3 py-1.5 text-xs font-semibold cursor-pointer disabled:opacity-40"
          >
            {availableFreezes > 0 ? 'Arm Freeze' : 'None Left'}
          </button>
        </div>

        <div className="p-3.5 rounded-xl bg-[var(--surface)] border border-[var(--border)] text-xs text-[var(--on-surface-dim)] leading-relaxed">
          <strong className="text-[var(--on-surface)]">Next Week’s Recommendation:</strong>{' '}
          {openWeak > 0
            ? `Clear your ${openWeak} flagged weak area${openWeak > 1 ? 's' : ''} with the 5-Min Blitz and complete 1 timed Mock Interview round.`
            : 'Push into the next roadmap stage, run 1 timed Mock Interview, and review your resume bullets with AI.'}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={copyDigest}
            className="sp-btn-secondary py-2.5 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[16px]">{copied ? 'check' : 'content_copy'}</span>
            <span>{copied ? 'Digest Copied!' : 'Copy Weekly Summary'}</span>
          </button>
          <button type="button" onClick={onClose} className="sp-btn-primary py-2.5 text-xs font-semibold cursor-pointer">
            Done
          </button>
        </div>
      </div>
    </div>,
    document.body
  )
}
