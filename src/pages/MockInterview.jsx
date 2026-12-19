import { useEffect, useRef, useState } from 'react'
import { useApp } from '../hooks/AppContext'
import { api } from '../services/api'
import RichMarkdownRenderer from '../components/RichMarkdownRenderer'
import AnimatedCounter from '../components/AnimatedCounter'
import { sound } from '../utils/sound'
import { triggerConfetti } from '../utils/confetti'
import { emitXpToast } from '../utils/viewTransition'

const ROUNDS = [
  { id: 'dsa', label: 'DSA & Coding', icon: 'code', mins: 30, desc: 'Algorithmic problem solving, Big-O trade-offs & edge cases' },
  { id: 'system-design', label: 'System Design', icon: 'hub', mins: 35, desc: 'APIs, scaling to 1,000+ RPS, caching, queues & DB design' },
  { id: 'cs-core', label: 'CS Core Viva', icon: 'memory', mins: 20, desc: 'OS, DBMS, Computer Networks & OOP deep-dive questions' },
]

const DIFFICULTIES = ['Easy', 'Medium', 'Hard']
const LANGUAGES = ['JavaScript', 'Python', 'Java', 'C++', 'C']

export default function MockInterview() {
  const { addPracticeQuestion } = useApp()
  const [roundType, setRoundType] = useState('dsa')
  const [difficulty, setDifficulty] = useState('Medium')
  const [language, setLanguage] = useState('JavaScript')
  const [started, setStarted] = useState(false)
  const [busy, setBusy] = useState(false)
  const [secondsLeft, setSecondsLeft] = useState(30 * 60)
  const [turns, setTurns] = useState([])
  const [answer, setAnswer] = useState('')
  const [scorecard, setScorecard] = useState(null)
  const [addedTopic, setAddedTopic] = useState(false)
  const endRef = useRef(null)

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [turns, busy, scorecard])

  useEffect(() => {
    if (!started || scorecard) return
    const timer = window.setInterval(() => {
      setSecondsLeft((s) => (s > 0 ? s - 1 : 0))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [started, scorecard])

  async function startInterview() {
    sound.playPop()
    const meta = ROUNDS.find((r) => r.id === roundType) || ROUNDS[0]
    setSecondsLeft(meta.mins * 60)
    setStarted(true)
    setScorecard(null)
    setAddedTopic(false)
    setTurns([])
    setBusy(true)
    try {
      const res = await api.runMockInterview({
        action: 'start',
        roundType,
        difficulty,
        language,
        history: [],
      })
      if (res?.success && res.data?.reply) {
        setTurns([{ id: Date.now(), role: 'assistant', text: res.data.reply, provider: res.data.provider }])
      }
    } catch (err) {
      setTurns([
        {
          id: Date.now(),
          role: 'assistant',
          text: `### Problem Statement\nDesign and implement an **LRU Cache** supporting \`get(key)\` and \`put(key, value)\` in **O(1)** time. Walk me through your data structures and invariant before writing code.\n\n*(Note: ${err?.message || 'Using local interviewer prompt'})*`,
        },
      ])
    } finally {
      setBusy(false)
    }
  }

  async function sendAnswer(e) {
    e.preventDefault()
    const clean = answer.trim()
    if (!clean || busy) return
    sound.playPop()

    const nextTurns = [...turns, { id: Date.now(), role: 'user', text: clean }]
    setTurns(nextTurns)
    setAnswer('')
    setBusy(true)

    try {
      const history = nextTurns.slice(-10).map((t) => ({ role: t.role, text: t.text.slice(0, 3000) }))
      const res = await api.runMockInterview({
        action: 'respond',
        roundType,
        difficulty,
        language,
        answer: clean,
        history,
      })
      if (res?.success && res.data?.reply) {
        setTurns((prev) => [...prev, { id: Date.now() + 1, role: 'assistant', text: res.data.reply, provider: res.data.provider }])
      }
    } catch {
      setTurns((prev) => [
        ...prev,
        {
          id: Date.now() + 1,
          role: 'assistant',
          text: 'Good breakdown. What is the exact **time and space complexity** of your approach, and what happens under concurrent or boundary inputs?',
        },
      ])
    } finally {
      setBusy(false)
    }
  }

  async function finishAndEvaluate() {
    if (busy || turns.length === 0) return
    sound.playPop()
    setBusy(true)
    try {
      const history = turns.slice(-12).map((t) => ({ role: t.role, text: t.text.slice(0, 3000) }))
      const res = await api.runMockInterview({
        action: 'evaluate',
        roundType,
        difficulty,
        language,
        answer: answer.trim() || undefined,
        history,
      })
      if (res?.success && res.data) {
        if (res.data.reply) {
          setTurns((prev) => [...prev, { id: Date.now() + 1, role: 'assistant', text: res.data.reply, provider: res.data.provider }])
        }
        if (res.data.scorecard) {
          setScorecard(res.data.scorecard)
          sound.playFanfare()
          triggerConfetti()
          if (res.data.xpAwarded) {
            emitXpToast(res.data.xpAwarded, 'Mock Interview Completed!')
          }
        }
      }
    } finally {
      setBusy(false)
    }
  }

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0')
  const ss = String(secondsLeft % 60).padStart(2, '0')

  return (
    <div className="w-full flex flex-col gap-4">
      {/* Header */}
      <div className="sp-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="mono text-[11px] font-bold uppercase tracking-wider text-[var(--primary)]">
            AI Technical Interview Simulator
          </div>
          <h1 className="font-display text-2xl font-bold text-[var(--on-surface)] m-0 mt-0.5">
            Live Mock Interview Room
          </h1>
          <p className="text-xs sm:text-sm text-[var(--on-surface-dim)] m-0 mt-1">
            Practice realistic timed technical rounds with progressive follow-ups and an instant 0–100 Hiring Scorecard.
          </p>
        </div>

        {started && (
          <div className="flex items-center gap-2.5 shrink-0">
            <div className="px-3.5 py-2 rounded-xl border border-[var(--border-bright)] bg-[var(--primary-bg)] mono text-sm font-extrabold text-[var(--primary)] inline-flex items-center gap-1.5">
              <span className="material-symbols-outlined text-[17px]">timer</span>
              <span>{mm}:{ss}</span>
            </div>
            {!scorecard && (
              <button
                type="button"
                disabled={busy || turns.length < 2}
                onClick={finishAndEvaluate}
                className="sp-btn-primary px-3.5 py-2 text-xs font-semibold disabled:opacity-45"
              >
                Finish & Score
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setStarted(false)
                setScorecard(null)
                setTurns([])
              }}
              className="sp-btn-secondary px-3 py-2 text-xs font-semibold"
            >
              New Round
            </button>
          </div>
        )}
      </div>

      {/* Setup Card */}
      {!started && (
        <div className="sp-card p-5 flex flex-col gap-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {ROUNDS.map((r) => {
              const active = roundType === r.id
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => {
                    sound.playPop()
                    setRoundType(r.id)
                  }}
                  className={`text-left p-4 rounded-xl border transition-all cursor-pointer ${
                    active
                      ? 'border-[var(--border-bright)] bg-[var(--primary-bg)] shadow-sm'
                      : 'border-[var(--border)] bg-[var(--surface-mid)]/60 hover:border-[var(--border-bright)]'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="inline-flex items-center gap-2 text-sm font-bold text-[var(--on-surface)]">
                      <span className="material-symbols-outlined text-[19px] text-[var(--primary)]">{r.icon}</span>
                      {r.label}
                    </span>
                    <span className="mono text-[10.5px] text-[var(--primary)]">{r.mins}m</span>
                  </div>
                  <p className="text-xs text-[var(--on-surface-dim)] m-0 leading-relaxed">{r.desc}</p>
                </button>
              )
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--border)]">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="mono text-xs text-[var(--on-surface-dim)]">Difficulty:</span>
              {DIFFICULTIES.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDifficulty(d)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                    difficulty === d
                      ? 'border-[var(--border-bright)] bg-[var(--primary-bg)] text-[var(--primary)]'
                      : 'border-[var(--border)] bg-[var(--surface-mid)] text-[var(--on-surface-dim)]'
                  }`}
                >
                  {d}
                </button>
              ))}

              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="ml-2 px-3 py-1.5 rounded-lg text-xs font-semibold border border-[var(--border)] bg-[var(--surface-mid)] text-[var(--on-surface)]"
              >
                {LANGUAGES.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={startInterview}
              className="sp-btn-primary px-5 py-2.5 text-sm font-semibold inline-flex items-center gap-2"
            >
              <span className="material-symbols-outlined text-[18px]">play_arrow</span>
              <span>Start Live Interview</span>
            </button>
          </div>
        </div>
      )}

      {/* Scorecard Banner */}
      {scorecard && (
        <div className="sp-card p-5 border border-[var(--border-bright)] sp-fadein">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[var(--border)]">
            <div>
              <span className="mono text-[11px] font-bold uppercase tracking-wider text-[var(--primary)]">
                Official Hiring Committee Scorecard
              </span>
              <h2 className="font-display text-xl font-bold text-[var(--on-surface)] m-0 mt-0.5">
                Verdict: <span className="text-[var(--primary)]">{scorecard.verdict}</span>
              </h2>
            </div>
            <div className="px-4 py-2 rounded-2xl bg-[var(--primary-bg)] border border-[var(--border-bright)] text-center">
              <div className="mono text-2xl font-extrabold text-[var(--primary)]">
                <AnimatedCounter value={scorecard.overallScore} suffix="/100" />
              </div>
              <div className="text-[10px] mono text-[var(--on-surface-dim)]">OVERALL SCORE</div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 my-4">
            {[
              ['Problem Solving', scorecard.breakdown?.problemSolving],
              ['Complexity', scorecard.breakdown?.complexity],
              ['Edge Cases', scorecard.breakdown?.edgeCases],
              ['Communication', scorecard.breakdown?.communication],
            ].map(([label, val]) => (
              <div key={label} className="p-3 rounded-xl bg-[var(--surface-mid)]/70 border border-[var(--border)]">
                <div className="text-[11px] text-[var(--on-surface-dim)]">{label}</div>
                <div className="mono text-lg font-bold text-[var(--on-surface)] mt-0.5">
                  <AnimatedCounter value={Number(val) || 0} suffix="%" />
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-400/30">
              <div className="font-bold text-emerald-400 mb-1">Key Strengths</div>
              <ul className="m-0 pl-4 space-y-1 text-[var(--on-surface)]">
                {(scorecard.strengths || []).map((s, idx) => (
                  <li key={idx}>{s}</li>
                ))}
              </ul>
            </div>
            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-400/30">
              <div className="font-bold text-amber-400 mb-1">Next Improvements</div>
              <ul className="m-0 pl-4 space-y-1 text-[var(--on-surface)]">
                {(scorecard.improvements || []).map((s, idx) => (
                  <li key={idx}>{s}</li>
                ))}
              </ul>
            </div>
          </div>

          {scorecard.recommendedTopic && (
            <div className="mt-4 pt-3 border-t border-[var(--border)] flex items-center justify-between gap-2 flex-wrap">
              <span className="text-xs text-[var(--on-surface-dim)]">
                Recommended drill topic: <strong className="text-[var(--on-surface)]">{scorecard.recommendedTopic}</strong>
              </span>
              <button
                type="button"
                disabled={addedTopic}
                onClick={() => {
                  addPracticeQuestion({
                    title: `${scorecard.recommendedTopic} Interview Drill`,
                    topic: scorecard.recommendedTopic,
                    source: 'Mock Interview',
                  })
                  setAddedTopic(true)
                  sound.playSuccess()
                }}
                className="sp-btn-secondary px-3 py-1.5 text-xs font-semibold"
              >
                {addedTopic ? 'Added to Practice Queue' : '+ Add Drill to Practice Queue'}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Transcript & Response Box */}
      {started && (
        <div className="sp-card p-4 flex flex-col gap-3">
          <div className="max-h-[52dvh] overflow-y-auto space-y-3 pr-1">
            {turns.map((t) => (
              <div key={t.id} className={`flex gap-2.5 ${t.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                {t.role === 'assistant' && (
                  <div className="w-7 h-7 rounded-lg bg-[var(--primary)] text-white flex items-center justify-center shrink-0 mt-0.5">
                    <span className="material-symbols-outlined text-[16px]">record_voice_over</span>
                  </div>
                )}
                <div
                  className={`max-w-[88%] rounded-2xl px-4 py-3 ${
                    t.role === 'user'
                      ? 'bg-[var(--primary)] text-white rounded-br-sm'
                      : 'bg-[var(--surface-mid)]/90 border border-[var(--border)] text-[var(--on-surface)] rounded-bl-sm'
                  }`}
                >
                  {t.role === 'user' ? (
                    <p className="m-0 text-[13px] leading-relaxed whitespace-pre-wrap">{t.text}</p>
                  ) : (
                    <RichMarkdownRenderer text={t.text} />
                  )}
                </div>
              </div>
            ))}
            {busy && (
              <div className="text-xs text-[var(--on-surface-dim)] flex items-center gap-2 py-1">
                <span className="w-2 h-2 rounded-full bg-[var(--primary)] animate-ping" />
                <span>Interviewer is evaluating your response...</span>
              </div>
            )}
            <div ref={endRef} />
          </div>

          {!scorecard && (
            <form onSubmit={sendAnswer} className="flex flex-col gap-2 pt-2 border-t border-[var(--border)]">
              <textarea
                rows={4}
                value={answer}
                onChange={(e) => setAnswer(e.target.value)}
                placeholder="Explain your approach, write code/pseudocode, and state your Time & Space complexity..."
                className="w-full p-3 rounded-xl border border-[var(--border)] bg-[var(--surface-mid)] text-[var(--on-surface)] text-sm mono outline-none focus:border-[var(--primary)]"
              />
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-[11px] text-[var(--on-surface-dim)]">
                  Tip: Reply 2–3 times, then click <strong>Finish & Score</strong> for your Hiring Scorecard.
                </span>
                <button
                  type="submit"
                  disabled={!answer.trim() || busy}
                  className="sp-btn-primary px-4 py-2 text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-45"
                >
                  <span className="material-symbols-outlined text-[16px]">send</span>
                  <span>Submit Response</span>
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </div>
  )
}
