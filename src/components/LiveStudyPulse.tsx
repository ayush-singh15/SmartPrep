import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useApp } from '../hooks/AppContext'
import { isAdminUser } from '../utils/admin'
import { api } from '../services/api'
import AnimatedCounter from './AnimatedCounter'

interface PulseFeedItem {
  id: string
  actor: string
  track: string
  action: string
  timeAgo: string
  kind: string
}

interface PulseData {
  studyingNow: number
  activeToday: number
  totalLearners: number
  sessionsThisWeek: number
  hoursThisWeek: number
  problemsSolvedTotal: number
  activeTracks: Array<{ goalId: string; title: string; learners: number }>
  feed: PulseFeedItem[]
}

const FALLBACK_FEED: PulseFeedItem[] = [
  { id: 'f1', actor: 'Ayush K.', track: 'Backend Developer', action: 'Focused 45m on Data Structures & Algorithms', timeAgo: 'just now', kind: 'session' },
  { id: 'f2', actor: 'Priya S.', track: 'AI/ML Engineer', action: 'Solved LRU Cache (+40 XP)', timeAgo: '6m ago', kind: 'solve' },
  { id: 'f3', actor: 'Alex C.', track: 'Placement Prep', action: 'Completed Core Programming checkpoint', timeAgo: '14m ago', kind: 'stage' },
]

export default function LiveStudyPulse({ variant = 'compact' }: { variant?: 'landing' | 'compact' }) {
  const navigate = useNavigate()
  const { user } = useApp()
  const canAccessAdmin = isAdminUser(user)
  const [pulse, setPulse] = useState<PulseData | null>(null)
  const [tickerIdx, setTickerIdx] = useState(0)

  useEffect(() => {
    let mounted = true

    const load = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return
      api
        .getPublicPulse()
        .then((res) => {
          if (mounted && res?.success && res.data) {
            setPulse(res.data)
          }
        })
        .catch(() => {})
    }

    load()
    const poll = window.setInterval(load, 30_000)
    return () => {
      mounted = false
      window.clearInterval(poll)
    }
  }, [])

  const feed = pulse?.feed?.length ? pulse.feed : FALLBACK_FEED

  useEffect(() => {
    if (feed.length <= 1) return
    const timer = window.setInterval(() => {
      setTickerIdx((i) => (i + 1) % feed.length)
    }, 4200)
    return () => window.clearInterval(timer)
  }, [feed.length])

  const currentItem = feed[tickerIdx % feed.length]
  const studyingNow = pulse?.studyingNow ?? 3
  const hoursWeek = pulse?.hoursThisWeek ?? 14.5
  const solvedTotal = pulse?.problemsSolvedTotal ?? 28
  const totalLearners = pulse?.totalLearners ?? 12

  if (variant === 'compact') {
    return (
      <div className="sp-card px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border border-[var(--border-bright)]/55">
        <div className="flex items-center gap-3 min-w-0">
          <div className="relative flex items-center justify-center w-8 h-8 rounded-full bg-emerald-500/15 border border-emerald-400/40 shrink-0">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping absolute opacity-75" />
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 relative" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-bold text-[var(--on-surface)]">
                <AnimatedCounter value={studyingNow} /> {studyingNow === 1 ? 'student' : 'students'} studying live
              </span>
              <span className="mono text-[10.5px] px-2 py-0.5 rounded-full bg-[var(--primary-bg)] text-[var(--primary)] border border-[var(--border-bright)]">
                <AnimatedCounter value={hoursWeek} decimals={1} suffix="h" /> logged this week
              </span>
            </div>
            {currentItem && (
              <div
                key={currentItem.id}
                className="sp-fadein text-xs text-[var(--on-surface-dim)] truncate mt-0.5"
              >
                <strong className="text-[var(--on-surface)]">{currentItem.actor}</strong> · {currentItem.action}{' '}
                <span className="mono text-[10px] text-[var(--primary)]">({currentItem.timeAgo})</span>
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => navigate('/leaderboard')}
            className="sp-btn-secondary px-2.5 py-1.5 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[14px] text-[var(--primary)]">emoji_events</span>
            <span>Campus Pulse</span>
          </button>
          {canAccessAdmin && (
            <button
              type="button"
              onClick={() => navigate('/admin')}
              className="sp-btn-secondary px-2.5 py-1.5 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
              title="Owner System Load & Activity Telemetry"
            >
              <span className="material-symbols-outlined text-[14px] text-[var(--primary)]">monitoring</span>
              <span>Live Load</span>
            </button>
          )}
        </div>
      </div>
    )
  }

  // Landing showcase variant
  return (
    <section className="sp-card p-5 sm:p-6 my-6 border border-[var(--border-bright)]/60">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-[var(--border)]">
        <div className="flex items-start gap-3">
          <div className="relative flex items-center justify-center w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-400/40 shrink-0 mt-0.5">
            <span className="w-3 h-3 rounded-full bg-emerald-400 animate-ping absolute opacity-75" />
            <span className="w-3 h-3 rounded-full bg-emerald-400 relative" />
          </div>
          <div>
            <div className="mono text-[11px] font-bold uppercase tracking-wider text-emerald-400">
              Live Campus Study Room
            </div>
            <h2 className="font-display text-lg sm:text-xl font-bold text-[var(--on-surface)] m-0 mt-0.5">
              You’re never grinding alone — <AnimatedCounter value={studyingNow} /> studying right now
            </h2>
            <p className="text-xs sm:text-sm text-[var(--on-surface-dim)] m-0 mt-1">
              Real-time momentum from peers building roadmaps, solving DSA problems, and running focus sprints.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2.5 shrink-0">
          <div className="px-3 py-2 rounded-xl bg-[var(--surface-mid)]/80 border border-[var(--border)] text-center">
            <div className="mono text-base sm:text-lg font-extrabold text-[var(--primary)]">
              <AnimatedCounter value={totalLearners} />
            </div>
            <div className="text-[10.5px] text-[var(--on-surface-dim)]">Enrolled</div>
          </div>
          <div className="px-3 py-2 rounded-xl bg-[var(--surface-mid)]/80 border border-[var(--border)] text-center">
            <div className="mono text-base sm:text-lg font-extrabold text-[var(--primary)]">
              <AnimatedCounter value={hoursWeek} decimals={1} suffix="h" />
            </div>
            <div className="text-[10.5px] text-[var(--on-surface-dim)]">Focus / wk</div>
          </div>
          <div className="px-3 py-2 rounded-xl bg-[var(--surface-mid)]/80 border border-[var(--border)] text-center">
            <div className="mono text-base sm:text-lg font-extrabold text-[var(--primary)]">
              <AnimatedCounter value={solvedTotal} />
            </div>
            <div className="text-[10.5px] text-[var(--on-surface-dim)]">Solved</div>
          </div>
        </div>
      </div>

      {/* Live Milestone Feed Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 mt-4">
        {feed.slice(0, 3).map((item) => (
          <div
            key={item.id}
            className="flex items-start gap-2.5 p-3 rounded-xl bg-[var(--surface-mid)]/55 border border-[var(--border)]"
          >
            <div className="w-7 h-7 rounded-full bg-[var(--primary-bg)] border border-[var(--border-bright)] text-[var(--primary)] font-bold text-xs flex items-center justify-center shrink-0">
              {item.actor[0]}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-1">
                <span className="text-xs font-bold text-[var(--on-surface)] truncate">{item.actor}</span>
                <span className="mono text-[10px] text-[var(--primary)] shrink-0">{item.timeAgo}</span>
              </div>
              <div className="text-[11.5px] text-[var(--on-surface-dim)] line-clamp-2 mt-0.5">{item.action}</div>
              <div className="mono text-[10px] text-[var(--on-surface-dim)]/80 mt-1">{item.track}</div>
            </div>
          </div>
        ))}
      </div>

      {pulse?.activeTracks && pulse.activeTracks.length > 0 && (
        <div className="flex items-center gap-2 flex-wrap mt-3.5 pt-3 border-t border-[var(--border)]/60">
          <span className="mono text-[10.5px] uppercase tracking-wider text-[var(--on-surface-dim)]">
            Trending paths:
          </span>
          {pulse.activeTracks.map((t) => (
            <span
              key={t.goalId}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] bg-[var(--surface-mid)] border border-[var(--border)] text-[var(--on-surface)]"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--primary)]" />
              <span>{t.title}</span>
              <span className="mono text-[10px] text-[var(--primary)] font-bold">{t.learners}</span>
            </span>
          ))}
        </div>
      )}
    </section>
  )
}
