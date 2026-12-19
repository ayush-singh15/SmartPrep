import { useEffect, useMemo, useState } from 'react'
import { sound } from '../utils/sound'

const PATTERNS = [
  { id: 'binary-search', label: 'Binary Search', icon: 'manage_search', time: 'O(log n)', space: 'O(1)' },
  { id: 'two-pointers', label: 'Two Pointers', icon: 'compare_arrows', time: 'O(n)', space: 'O(1)' },
  { id: 'sliding-window', label: 'Sliding Window', icon: 'view_week', time: 'O(n)', space: 'O(1)' },
  { id: 'lru-cache', label: 'LRU Cache', icon: 'memory', time: 'O(1)', space: 'O(cap)' },
]

const BS_ARR = [2, 6, 11, 15, 19, 24, 31, 38, 45, 52]
const BS_TARGET = 31

const TP_ARR = [1, 3, 5, 7, 10, 12, 16, 20]
const TP_TARGET = 17

const SW_ARR = [4, 2, 1, 7, 8, 1, 2, 8, 1, 0]
const SW_K = 3

function buildBinarySearchSteps() {
  const steps = []
  let l = 0
  let r = BS_ARR.length - 1
  while (l <= r) {
    const mid = l + Math.floor((r - l) / 2)
    const val = BS_ARR[mid]
    if (val === BS_TARGET) {
      steps.push({ l, r, mid, found: mid, note: `Found target ${BS_TARGET} at index ${mid} in O(log n)!` })
      break
    } else if (val < BS_TARGET) {
      steps.push({ l, r, mid, found: -1, note: `arr[${mid}] = ${val} < ${BS_TARGET} → discard left half (l = ${mid + 1})` })
      l = mid + 1
    } else {
      steps.push({ l, r, mid, found: -1, note: `arr[${mid}] = ${val} > ${BS_TARGET} → discard right half (r = ${mid - 1})` })
      r = mid - 1
    }
  }
  return steps
}

function buildTwoPointerSteps() {
  const steps = []
  let l = 0
  let r = TP_ARR.length - 1
  while (l < r) {
    const sum = TP_ARR[l] + TP_ARR[r]
    if (sum === TP_TARGET) {
      steps.push({ l, r, found: true, note: `Match! ${TP_ARR[l]} + ${TP_ARR[r]} = ${TP_TARGET} (indices ${l}, ${r})` })
      break
    } else if (sum < TP_TARGET) {
      steps.push({ l, r, found: false, note: `${TP_ARR[l]} + ${TP_ARR[r]} = ${sum} < ${TP_TARGET} → move left pointer right (l++)` })
      l++
    } else {
      steps.push({ l, r, found: false, note: `${TP_ARR[l]} + ${TP_ARR[r]} = ${sum} > ${TP_TARGET} → move right pointer left (r--)` })
      r--
    }
  }
  return steps
}

function buildSlidingWindowSteps() {
  const steps = []
  let bestSum = -Infinity
  let bestStart = 0
  let curr = 0
  for (let i = 0; i < SW_K; i++) curr += SW_ARR[i]
  bestSum = curr
  steps.push({ start: 0, end: SW_K - 1, curr, bestSum, bestStart, note: `Initial window [0..${SW_K - 1}] sum = ${curr} (best = ${bestSum})` })
  for (let start = 1; start <= SW_ARR.length - SW_K; start++) {
    const end = start + SW_K - 1
    const dropped = SW_ARR[start - 1]
    const added = SW_ARR[end]
    curr = curr - dropped + added
    if (curr > bestSum) {
      bestSum = curr
      bestStart = start
    }
    steps.push({
      start,
      end,
      curr,
      bestSum,
      bestStart,
      note: `Slide: -${dropped} +${added} → window [${start}..${end}] sum = ${curr} (best = ${bestSum})`,
    })
  }
  return steps
}

export default function AlgorithmPlayground() {
  const [pattern, setPattern] = useState('binary-search')
  const [stepIdx, setStepIdx] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [speedMs, setSpeedMs] = useState(850)

  // LRU Cache interactive state (capacity 4)
  const [lruList, setLruList] = useState([
    { key: 'A', val: 10 },
    { key: 'B', val: 20 },
    { key: 'C', val: 30 },
  ])
  const [lruNote, setLruNote] = useState('Most Recently Used (MRU) is on the left; LRU evicted from the right (capacity 4).')
  const [lruKey, setLruKey] = useState('D')

  const bsSteps = useMemo(() => buildBinarySearchSteps(), [])
  const tpSteps = useMemo(() => buildTwoPointerSteps(), [])
  const swSteps = useMemo(() => buildSlidingWindowSteps(), [])

  const activeSteps =
    pattern === 'binary-search' ? bsSteps : pattern === 'two-pointers' ? tpSteps : pattern === 'sliding-window' ? swSteps : []
  const currentMeta = PATTERNS.find((p) => p.id === pattern) || PATTERNS[0]

  useEffect(() => {
    setPlaying(false)
    setStepIdx(0)
  }, [pattern])

  useEffect(() => {
    if (!playing || pattern === 'lru-cache') return
    if (stepIdx >= activeSteps.length - 1) {
      setPlaying(false)
      return
    }
    const timer = window.setTimeout(() => {
      setStepIdx((i) => Math.min(activeSteps.length - 1, i + 1))
    }, speedMs)
    return () => window.clearTimeout(timer)
  }, [playing, stepIdx, activeSteps.length, speedMs, pattern])

  function lruAccess(key) {
    sound.playPop()
    const clean = String(key || '').trim().toUpperCase().slice(0, 2) || 'X'
    const existing = lruList.find((item) => item.key === clean)
    if (existing) {
      const next = [existing, ...lruList.filter((item) => item.key !== clean)]
      setLruList(next)
      setLruNote(`GET(${clean}) → HIT! Value ${existing.val} promoted to MRU head in O(1).`)
    } else {
      const nextItem = { key: clean, val: Math.floor(Math.random() * 89) + 10 }
      let next = [nextItem, ...lruList]
      let evicted = null
      if (next.length > 4) {
        evicted = next.pop()
      }
      setLruList(next)
      setLruNote(
        evicted
          ? `PUT(${clean}, ${nextItem.val}) → Inserted at head & evicted LRU key ${evicted.key}.`
          : `PUT(${clean}, ${nextItem.val}) → Inserted at MRU head in O(1).`
      )
    }
  }

  const bs = bsSteps[Math.min(stepIdx, bsSteps.length - 1)]
  const tp = tpSteps[Math.min(stepIdx, tpSteps.length - 1)]
  const sw = swSteps[Math.min(stepIdx, swSteps.length - 1)]

  return (
    <div className="w-full flex flex-col gap-5">
      <div className="sp-card p-5 sm:p-6">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <div className="mono text-[11px] font-bold uppercase tracking-wider text-[var(--primary)]">
              Interactive Visual Intuition
            </div>
            <h1 className="font-display text-2xl font-bold text-[var(--on-surface)] m-0 mt-1">
              Algorithm & Complexity Playground
            </h1>
            <p className="text-xs sm:text-sm text-[var(--on-surface-dim)] m-0 mt-1.5">
              Step through core interview patterns visually—pointers, sliding windows, and O(1) LRU cache eviction.
            </p>
          </div>
          <div className="flex items-center gap-2 mono text-xs">
            <span className="px-3 py-1 rounded-full bg-[var(--primary-bg)] text-[var(--primary)] border border-[var(--border-bright)] font-bold">
              Time: {currentMeta.time}
            </span>
            <span className="px-3 py-1 rounded-full bg-[var(--surface-mid)] text-[var(--on-surface)] border border-[var(--border)] font-semibold">
              Space: {currentMeta.space}
            </span>
          </div>
        </div>

        {/* Pattern Tabs */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 mt-5">
          {PATTERNS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                sound.playPop()
                setPattern(p.id)
              }}
              className={`px-3 py-2.5 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                pattern === p.id
                  ? 'border-[var(--border-bright)] bg-[var(--primary-bg)] text-[var(--primary)]'
                  : 'border-[var(--border)] bg-[var(--surface-mid)] text-[var(--on-surface-dim)] hover:text-[var(--on-surface)]'
              }`}
            >
              <span className="material-symbols-outlined text-[16px]">{p.icon}</span>
              <span>{p.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Stage Canvas */}
      <div className="sp-card p-5 sm:p-6 flex flex-col gap-5">
        {pattern === 'binary-search' && bs && (
          <>
            <div className="mono text-xs text-[var(--on-surface-dim)]">
              Target: <strong className="text-[var(--primary)]">{BS_TARGET}</strong> · Step {stepIdx + 1} / {bsSteps.length}
            </div>
            <div className="grid grid-cols-5 sm:grid-cols-10 gap-2">
              {BS_ARR.map((val, i) => {
                const inRange = i >= bs.l && i <= bs.r
                const isMid = i === bs.mid
                const isFound = i === bs.found
                return (
                  <div
                    key={i}
                    className={`rounded-xl border p-2.5 text-center transition-all duration-300 ${
                      isFound
                        ? 'border-emerald-400 bg-emerald-500/20 text-emerald-300 scale-105'
                        : isMid
                          ? 'border-[var(--border-bright)] bg-[var(--primary-bg)] text-[var(--primary)] scale-105'
                          : inRange
                            ? 'border-[var(--border)] bg-[var(--surface-mid)] text-[var(--on-surface)]'
                            : 'border-[var(--border)]/40 bg-[var(--surface)] opacity-35 text-[var(--on-surface-dim)]'
                    }`}
                  >
                    <div className="mono text-base font-extrabold">{val}</div>
                    <div className="mono text-[9.5px] mt-1">
                      {isFound ? 'HIT' : isMid ? 'MID' : i === bs.l ? 'L' : i === bs.r ? 'R' : `[${i}]`}
                    </div>
                  </div>
                )
              })}
            </div>
            <div className="p-3.5 rounded-xl bg-[var(--surface-mid)] border border-[var(--border)] mono text-xs text-[var(--on-surface)]">
              {bs.note}
            </div>
          </>
        )}

        {pattern === 'two-pointers' && tp && (
          <>
            <div className="mono text-xs text-[var(--on-surface-dim)]">
              Target Pair Sum: <strong className="text-[var(--primary)]">{TP_TARGET}</strong> · Step {stepIdx + 1} / {tpSteps.length}
            </div>
            <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
              {TP_ARR.map((val, i) => {
                const isL = i === tp.l
                const isR = i === tp.r
                return (
                  <div
                    key={i}
                    className={`rounded-xl border p-3 text-center transition-all duration-300 ${
                      tp.found && (isL || isR)
                        ? 'border-emerald-400 bg-emerald-500/20 text-emerald-300 scale-105'
                        : isL || isR
                          ? 'border-[var(--border-bright)] bg-[var(--primary-bg)] text-[var(--primary)] scale-105'
                          : 'border-[var(--border)] bg-[var(--surface-mid)] text-[var(--on-surface)]'
                    }`}
                  >
                    <div className="mono text-base font-extrabold">{val}</div>
                    <div className="mono text-[10px] mt-1">{isL ? 'LEFT' : isR ? 'RIGHT' : `[${i}]`}</div>
                  </div>
                )
              })}
            </div>
            <div className="p-3.5 rounded-xl bg-[var(--surface-mid)] border border-[var(--border)] mono text-xs text-[var(--on-surface)]">
              {tp.note}
            </div>
          </>
        )}

        {pattern === 'sliding-window' && sw && (
          <>
            <div className="mono text-xs text-[var(--on-surface-dim)]">
              Window Size k = <strong className="text-[var(--primary)]">{SW_K}</strong> · Current Sum = <strong>{sw.curr}</strong> · Best = <strong className="text-emerald-400">{sw.bestSum}</strong>
            </div>
            <div className="grid grid-cols-5 sm:grid-cols-10 gap-2 items-end h-40">
              {SW_ARR.map((val, i) => {
                const inWin = i >= sw.start && i <= sw.end
                const barH = Math.max(26, (val / 8) * 112)
                return (
                  <div key={i} className="flex flex-col items-center gap-1">
                    <div
                      style={{ height: `${barH}px` }}
                      className={`w-full rounded-t-lg border flex items-end justify-center pb-1 mono text-xs font-extrabold transition-all duration-300 ${
                        inWin
                          ? 'bg-[var(--primary-bg)] border-[var(--border-bright)] text-[var(--primary)]'
                          : 'bg-[var(--surface-mid)] border-[var(--border)] text-[var(--on-surface-dim)] opacity-60'
                      }`}
                    >
                      {val}
                    </div>
                    <span className="mono text-[9.5px] text-[var(--on-surface-dim)]">[{i}]</span>
                  </div>
                )
              })}
            </div>
            <div className="p-3.5 rounded-xl bg-[var(--surface-mid)] border border-[var(--border)] mono text-xs text-[var(--on-surface)]">
              {sw.note}
            </div>
          </>
        )}

        {pattern === 'lru-cache' && (
          <>
            <div className="flex items-center gap-2 flex-wrap">
              {['A', 'B', 'C', 'D', 'E'].map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => lruAccess(k)}
                  className="sp-btn-secondary px-3 py-1.5 mono text-xs font-bold cursor-pointer"
                >
                  get/put({k})
                </button>
              ))}
              <input
                value={lruKey}
                onChange={(e) => setLruKey(e.target.value.toUpperCase().slice(0, 2))}
                className="sp-input w-16 px-2.5 py-1.5 mono text-xs text-center rounded-lg"
                maxLength={2}
              />
              <button
                type="button"
                onClick={() => lruAccess(lruKey)}
                className="sp-btn-primary px-3 py-1.5 mono text-xs font-bold cursor-pointer"
              >
                Access
              </button>
            </div>
            <div className="flex items-center gap-3 overflow-x-auto pb-2">
              <span className="mono text-[10px] font-bold text-emerald-400 shrink-0">MRU →</span>
              {lruList.map((node, i) => (
                <div
                  key={node.key}
                  className={`min-w-[96px] p-3 rounded-xl border text-center shrink-0 transition-all ${
                    i === 0
                      ? 'border-emerald-400 bg-emerald-500/15 text-emerald-300'
                      : i === lruList.length - 1
                        ? 'border-amber-400/60 bg-amber-500/10 text-amber-300'
                        : 'border-[var(--border-bright)] bg-[var(--surface-mid)] text-[var(--on-surface)]'
                  }`}
                >
                  <div className="mono text-lg font-extrabold">{node.key}</div>
                  <div className="mono text-[10px] opacity-80">val: {node.val}</div>
                </div>
              ))}
              <span className="mono text-[10px] font-bold text-amber-400 shrink-0">← LRU</span>
            </div>
            <div className="p-3.5 rounded-xl bg-[var(--surface-mid)] border border-[var(--border)] mono text-xs text-[var(--on-surface)]">
              {lruNote}
            </div>
          </>
        )}

        {/* Controls for stepped visualizers */}
        {pattern !== 'lru-cache' && (
          <div className="flex items-center justify-between gap-3 pt-2 border-t border-[var(--border)] flex-wrap">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  sound.playPop()
                  if (stepIdx >= activeSteps.length - 1) setStepIdx(0)
                  setPlaying((p) => !p)
                }}
                className="sp-btn-primary px-4 py-2 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px]">{playing ? 'pause' : 'play_arrow'}</span>
                <span>{playing ? 'Pause' : stepIdx >= activeSteps.length - 1 ? 'Replay' : 'Play'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  sound.playPop()
                  setPlaying(false)
                  setStepIdx((i) => Math.max(0, i - 1))
                }}
                className="sp-btn-secondary px-3 py-2 text-xs font-semibold cursor-pointer"
              >
                Prev
              </button>
              <button
                type="button"
                onClick={() => {
                  sound.playPop()
                  setPlaying(false)
                  setStepIdx((i) => Math.min(activeSteps.length - 1, i + 1))
                }}
                className="sp-btn-secondary px-3 py-2 text-xs font-semibold cursor-pointer"
              >
                Step
              </button>
              <button
                type="button"
                onClick={() => {
                  sound.playPop()
                  setPlaying(false)
                  setStepIdx(0)
                }}
                className="sp-btn-secondary px-3 py-2 text-xs font-semibold cursor-pointer"
              >
                Reset
              </button>
            </div>
            <label className="flex items-center gap-2 mono text-[11px] text-[var(--on-surface-dim)]">
              <span>Speed</span>
              <input
                type="range"
                min={300}
                max={1400}
                step={100}
                value={1700 - speedMs}
                onChange={(e) => setSpeedMs(1700 - Number(e.target.value))}
              />
            </label>
          </div>
        )}
      </div>
    </div>
  )
}
