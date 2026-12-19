import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useApp } from '../hooks/AppContext'
import { sound } from '../utils/sound'
import { triggerConfetti } from '../utils/confetti'
import { emitXpToast } from '../utils/viewTransition'

interface FlashCard {
  topic: string
  q: string
  a: string
}

const QUESTION_BANK: FlashCard[] = [
  {
    topic: 'Arrays & Hashing',
    q: 'Why does a Hash Map reduce Two Sum / subarray-sum lookup from O(n²) to O(n)?',
    a: 'Storing prefix values or complements in a hash map trades O(n) space for O(1) average-case lookup per element in a single pass.',
  },
  {
    topic: 'Binary Search & Monotonicity',
    q: 'How do you prevent integer overflow and infinite 2-element loops in Binary Search?',
    a: 'Compute mid = left + Math.floor((right - left) / 2), and match loop condition (left <= right vs left < right) strictly with mid + 1 / mid - 1 updates.',
  },
  {
    topic: 'REST APIs & Rate Limiting',
    q: 'Why use a Sliding Window Redis limiter keyed by user token hash instead of IP alone?',
    a: 'University/corporate NAT networks share 1 public IP across hundreds of users; per-user keys prevent false 429 lockouts while sliding windows stop boundary bursts.',
  },
  {
    topic: 'SQL & Indexing',
    q: 'When does a composite B-Tree index (userId, goalId) speed up queries?',
    a: 'It obeys the leftmost-prefix rule: fast for WHERE userId = ? AND goalId = ? or WHERE userId = ?, and enforces O(log n) uniqueness checks.',
  },
  {
    topic: 'Concurrency & Caching',
    q: 'What is a cache stampede (thundering herd) and how does single-flight coalescing stop it?',
    a: 'When 1,000 requests miss an expired key simultaneously, single-flight shares 1 in-flight DB Promise across all 999 waiters so the DB sees only 1 query.',
  },
  {
    topic: 'Trees & Graphs',
    q: 'When should you choose BFS over DFS on a graph?',
    a: 'Choose BFS for shortest path in unweighted graphs or level-order traversal; choose DFS for cycle detection, backtracking, and topological sort.',
  },
  {
    topic: 'System Design & Auth',
    q: 'Why pair a short-lived 15m JWT access token with a rotating HttpOnly refresh token?',
    a: 'Short access tokens limit stateless compromise windows, while DB-backed rotating refresh tokens allow instant server-side revocation on logout.',
  },
]

export default function WeakSpotBlitzModal({ onClose }: { onClose: () => void }) {
  const { weakAreas, awardPracticeXp } = useApp()
  const touchStartX = useRef<number | null>(null)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const deck = useMemo<FlashCard[]>(() => {
    const custom: FlashCard[] = (weakAreas || []).slice(0, 2).map((w) => ({
      topic: w.topic,
      q: `Weak-Spot Check — ${w.topic}: What is the core invariant, time/space complexity, and #1 boundary trap you must check?`,
      a: `1) State the invariant in 1 sentence. 2) Verify empty/single-element/duplicate inputs. 3) Confirm worst-case Time & Space Big-O before coding.`,
    }))
    const merged = [...custom, ...QUESTION_BANK]
    return merged.slice(0, 5)
  }, [weakAreas])

  const [idx, setIdx] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [nailedCount, setNailedCount] = useState(0)
  const [done, setDone] = useState(false)
  const [swipeDir, setSwipeDir] = useState<'left' | 'right' | null>(null)

  const card = deck[idx]

  function advance(nailed: boolean) {
    sound.playPop()
    setSwipeDir(nailed ? 'right' : 'left')
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try { navigator.vibrate(10) } catch { /* ignore */ }
    }
    if (nailed) setNailedCount((c) => c + 1)

    window.setTimeout(() => {
      setSwipeDir(null)
      setFlipped(false)
      if (idx + 1 >= deck.length) {
        setDone(true)
        sound.playFanfare()
        triggerConfetti()
        emitXpToast(40, 'Weak-Spot Blitz Cleared!')
        awardPracticeXp(`blitz-${Date.now()}`)
      } else {
        setIdx((i) => i + 1)
      }
    }, 180)
  }

  function restartDeck() {
    sound.playPop()
    setIdx(0)
    setFlipped(false)
    setNailedCount(0)
    setDone(false)
    setSwipeDir(null)
  }

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="5-Minute Weak-Spot Blitz"
      className="fixed inset-0 z-[999] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="sp-card sp-spatial-sheet w-full max-w-md p-5 flex flex-col gap-4 border border-[var(--border-bright)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div>
            <div className="mono text-[10.5px] font-bold uppercase tracking-wider text-[var(--primary)]">
              5-Minute Daily Blitz · Card {Math.min(idx + 1, deck.length)}/{deck.length}
            </div>
            <h2 className="font-display text-lg font-bold text-[var(--on-surface)] m-0">
              Weak-Spot Recall Deck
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

        {!done && card ? (
          <>
            {/* Progress Dots */}
            <div className="flex gap-1.5">
              {deck.map((_, i) => (
                <div
                  key={i}
                  className={`h-1.5 flex-1 rounded-full transition-colors ${
                    i <= idx ? 'bg-[var(--primary)]' : 'bg-[var(--surface-mid)]'
                  }`}
                />
              ))}
            </div>

            {/* Interactive Flip & Swipe Card */}
            <div
              role="button"
              tabIndex={0}
              onClick={() => {
                sound.playPop()
                setFlipped((f) => !f)
              }}
              onKeyDown={(e) => {
                if (e.key === ' ' || e.key === 'Enter') {
                  e.preventDefault()
                  setFlipped((f) => !f)
                }
              }}
              onTouchStart={(e) => {
                touchStartX.current = e.touches[0]?.clientX ?? null
              }}
              onTouchEnd={(e) => {
                if (touchStartX.current === null) return
                const dx = (e.changedTouches[0]?.clientX ?? touchStartX.current) - touchStartX.current
                touchStartX.current = null
                if (Math.abs(dx) > 65) {
                  advance(dx > 0)
                }
              }}
              style={{
                transform:
                  swipeDir === 'right'
                    ? 'translate3d(28px, 0, 0) rotate(3deg)'
                    : swipeDir === 'left'
                      ? 'translate3d(-28px, 0, 0) rotate(-3deg)'
                      : 'translate3d(0, 0, 0)',
                opacity: swipeDir ? 0.4 : 1,
                transition: 'transform 0.18s ease, opacity 0.18s ease',
              }}
              className="min-h-[210px] p-5 rounded-2xl border border-[var(--border-bright)]/70 bg-[var(--surface-mid)]/85 flex flex-col justify-between cursor-pointer select-none"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="mono text-[10.5px] px-2.5 py-0.5 rounded-full bg-[var(--primary-bg)] text-[var(--primary)] font-bold">
                  {card.topic}
                </span>
                <span className="mono text-[10px] text-[var(--on-surface-dim)]">
                  {flipped ? 'ANSWER' : 'TAP TO FLIP'}
                </span>
              </div>

              <p className="text-sm sm:text-[15px] font-medium leading-relaxed text-[var(--on-surface)] my-4">
                {flipped ? card.a : card.q}
              </p>

              <div className="text-[11px] text-[var(--on-surface-dim)] flex items-center justify-between">
                <span>Swipe left/right on phone or use buttons</span>
                <span className="material-symbols-outlined text-[16px] text-[var(--primary)]">flip</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => advance(false)}
                className="sp-btn-secondary py-2.5 text-xs font-semibold inline-flex items-center justify-center gap-1.5"
              >
                <span className="material-symbols-outlined text-[16px] text-amber-400">replay</span>
                <span>Review Later</span>
              </button>
              <button
                type="button"
                onClick={() => advance(true)}
                className="sp-btn-primary py-2.5 text-xs font-semibold inline-flex items-center justify-center gap-1.5"
              >
                <span className="material-symbols-outlined text-[16px]">check_circle</span>
                <span>Nailed It</span>
              </button>
            </div>
          </>
        ) : (
          <div className="py-6 text-center flex flex-col items-center gap-3">
            <div className="w-14 h-14 rounded-2xl bg-emerald-500/15 border border-emerald-400/40 flex items-center justify-center text-emerald-400">
              <span className="material-symbols-outlined text-[30px]">military_tech</span>
            </div>
            <h3 className="font-display text-xl font-bold text-[var(--on-surface)] m-0">
              Blitz Complete — +40 XP Earned!
            </h3>
            <p className="text-xs text-[var(--on-surface-dim)] m-0">
              You recalled <strong>{nailedCount}/{deck.length}</strong> concepts cleanly. Daily active recall locks patterns into long-term memory.
            </p>
            <div className="flex items-center gap-2 mt-2">
              <button type="button" onClick={restartDeck} className="sp-btn-secondary px-4 py-2.5 text-xs font-semibold cursor-pointer">
                Replay Deck
              </button>
              <button type="button" onClick={onClose} className="sp-btn-primary px-6 py-2.5 text-xs font-semibold cursor-pointer">
                Back to Workspace
              </button>
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body
  )
}
