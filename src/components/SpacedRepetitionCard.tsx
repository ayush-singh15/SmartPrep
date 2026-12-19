import { useMemo, useState } from 'react'
import { useApp } from '../hooks/AppContext'
import { sound } from '../utils/sound'
import { emitXpToast } from '../utils/viewTransition'

interface Sm2Entry {
  intervalDays: number
  ease: number
  dueAt: number
  reps: number
}

const STORAGE_KEY = 'smartprep_sm2_v1'
const DAY_MS = 24 * 60 * 60 * 1000

const CORE_REVIEW_ITEMS = [
  { id: 'core-bs', title: 'Binary Search Boundary & Overflow', topic: 'Binary Search' },
  { id: 'core-lru', title: 'LRU Cache (HashMap + Doubly Linked List)', topic: 'Design / DSA' },
  { id: 'core-sql', title: 'Composite B-Tree Index Leftmost Prefix', topic: 'SQL & DBMS' },
  { id: 'core-jwt', title: 'Rotating Refresh Token vs Access JWT', topic: 'Auth & Security' },
]

function loadSm2(): Record<string, Sm2Entry> {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}')
  } catch {
    return {}
  }
}

function saveSm2(map: Record<string, Sm2Entry>) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(map))
  } catch {
    // ignore storage errors
  }
}

export default function SpacedRepetitionCard() {
  const { practice, awardPracticeXp } = useApp()
  const [sm2Map, setSm2Map] = useState<Record<string, Sm2Entry>>(() => loadSm2())

  const allItems = useMemo(() => {
    const fromPractice = (practice || []).slice(0, 6).map((p) => ({
      id: `p-${p.id}`,
      title: p.title,
      topic: p.topic || 'Practice',
    }))
    return [...fromPractice, ...CORE_REVIEW_ITEMS]
  }, [practice])

  const now = Date.now()
  const dueItems = useMemo(() => {
    return allItems.filter((item) => {
      const entry = sm2Map[item.id]
      return !entry || entry.dueAt <= now
    })
  }, [allItems, sm2Map, now])

  const active = dueItems[0]

  function rateCard(id: string, quality: 'again' | 'good' | 'easy') {
    sound.playPop()
    const prev = sm2Map[id] || { intervalDays: 1, ease: 2.5, dueAt: 0, reps: 0 }
    let intervalDays = 1
    let ease = prev.ease
    let reps = prev.reps

    if (quality === 'again') {
      intervalDays = 1
      ease = Math.max(1.3, ease - 0.2)
      reps = 0
    } else if (quality === 'good') {
      intervalDays = reps === 0 ? 1 : reps === 1 ? 3 : Math.round(prev.intervalDays * ease)
      reps += 1
    } else {
      intervalDays = reps === 0 ? 3 : reps === 1 ? 7 : Math.round(prev.intervalDays * ease * 1.3)
      ease = Math.min(3.0, ease + 0.15)
      reps += 1
    }

    const next = {
      ...sm2Map,
      [id]: {
        intervalDays,
        ease,
        reps,
        dueAt: Date.now() + intervalDays * DAY_MS,
      },
    }
    setSm2Map(next)
    saveSm2(next)

    if (quality !== 'again') {
      emitXpToast(15, `Reviewed! Next due in ${intervalDays}d`)
      awardPracticeXp(`sm2-${id}-${Date.now()}`)
    }
  }

  return (
    <div className="sp-card p-4 sm:p-5 flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <span className="material-symbols-outlined text-[var(--primary)] text-[20px]">event_repeat</span>
          <div>
            <h3 className="text-sm font-bold text-[var(--on-surface)] m-0">Spaced Repetition (SM-2)</h3>
            <p className="text-[11px] text-[var(--on-surface-dim)] m-0">
              Intervals: 1d → 3d → 7d → 21d
            </p>
          </div>
        </div>
        <span className="mono text-[10.5px] font-bold px-2.5 py-0.5 rounded-full bg-[var(--primary-bg)] text-[var(--primary)] border border-[var(--border-bright)]">
          {dueItems.length} DUE TODAY
        </span>
      </div>

      {active ? (
        <div className="p-3.5 rounded-xl bg-[var(--surface-mid)] border border-[var(--border)] flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs sm:text-sm font-semibold text-[var(--on-surface)]">{active.title}</span>
            <span className="mono text-[10px] px-2 py-0.5 rounded bg-[var(--surface-low)] text-[var(--on-surface-dim)] shrink-0">
              {active.topic}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => rateCard(active.id, 'again')}
              className="py-2 rounded-lg border border-rose-400/40 bg-rose-500/10 text-rose-300 mono text-[11px] font-bold cursor-pointer hover:bg-rose-500/20"
            >
              Again (1d)
            </button>
            <button
              type="button"
              onClick={() => rateCard(active.id, 'good')}
              className="py-2 rounded-lg border border-amber-400/40 bg-amber-500/10 text-amber-300 mono text-[11px] font-bold cursor-pointer hover:bg-amber-500/20"
            >
              Good (+15 XP)
            </button>
            <button
              type="button"
              onClick={() => rateCard(active.id, 'easy')}
              className="py-2 rounded-lg border border-emerald-400/40 bg-emerald-500/10 text-emerald-300 mono text-[11px] font-bold cursor-pointer hover:bg-emerald-500/20"
            >
              Easy (3d+)
            </button>
          </div>
        </div>
      ) : (
        <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-400/30 text-xs text-emerald-300 flex items-center gap-2">
          <span className="material-symbols-outlined text-[18px]">check_circle</span>
          <span>All reviews cleared for today! Your memory curve is locked in.</span>
        </div>
      )}
    </div>
  )
}
