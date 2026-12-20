import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { api } from '../services/api'
import { useApp } from '../hooks/AppContext'
import { sound } from '../utils/sound'
import { triggerConfetti } from '../utils/confetti'
import { emitXpToast } from '../utils/viewTransition'

const DEFAULT_SUBJECTS: Array<{ name: string; priority: 'weak' | 'medium' | 'strong' }> = [
  { name: 'Operating Systems', priority: 'weak' },
  { name: 'DBMS', priority: 'medium' },
  { name: 'Computer Networks', priority: 'medium' },
  { name: 'Data Structures & Algorithms', priority: 'weak' },
  { name: 'Theory of Automata (TAFL)', priority: 'medium' },
  { name: 'Software Engineering', priority: 'strong' },
]

export default function ExamRescueModal({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate()
  const { registerCustomGoal } = useApp()

  const [university, setUniversity] = useState('AKTU')
  const [course, setCourse] = useState('B.Tech CSE')
  const [totalDays, setTotalDays] = useState(10)
  const [dailyStudyHours, setDailyStudyHours] = useState(6)
  const [targetMarks, setTargetMarks] = useState(48)
  const [subjects, setSubjects] = useState(DEFAULT_SUBJECTS)
  const [newSubject, setNewSubject] = useState('')

  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [plan, setPlan] = useState<any | null>(null)
  const [viewTab, setViewTab] = useState<'topics' | 'schedule'>('topics')

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  function addSubject() {
    const clean = newSubject.trim()
    if (clean.length < 2 || subjects.length >= 10) return
    sound.playPop()
    setSubjects((prev) => [...prev, { name: clean, priority: 'medium' }])
    setNewSubject('')
  }

  function updatePriority(idx: number, priority: 'weak' | 'medium' | 'strong') {
    sound.playPop()
    setSubjects((prev) => prev.map((s, i) => (i === idx ? { ...s, priority } : s)))
  }

  function removeSubject(idx: number) {
    if (subjects.length <= 1) return
    sound.playPop()
    setSubjects((prev) => prev.filter((_, i) => i !== idx))
  }

  async function runRescue(saveAsGoal: boolean) {
    if (subjects.length === 0) {
      setError('Add at least 1 subject.')
      return
    }
    setError('')
    setBusy(true)
    sound.playPop()
    try {
      const res = await api.generateExamRescue({
        university: university.trim() || 'AKTU',
        course: course.trim() || 'B.Tech CSE',
        totalDays,
        dailyStudyHours,
        targetMarks,
        saveAsGoal,
        subjects,
      })
      if (res?.success && res.data?.rescuePlan) {
        setPlan(res.data.rescuePlan)
        if (saveAsGoal && res.data.goal && res.data.progress) {
          registerCustomGoal(res.data.goal, res.data.progress)
          sound.playFanfare()
          triggerConfetti()
          emitXpToast(res.data.xpAwarded || 35, '80/20 Exam Rescue Plan Saved!')
          onClose()
          navigate('/roadmap')
        } else {
          sound.playSuccess()
        }
      }
    } catch (err: any) {
      setError(err?.message || 'Unable to generate 80/20 rescue plan right now.')
    } finally {
      setBusy(false)
    }
  }

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="80/20 Exam Rescue Planner"
      className="fixed inset-0 z-[999] bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className="sp-card sp-spatial-sheet w-full max-w-3xl max-h-[92vh] overflow-y-auto p-5 sm:p-6 flex flex-col gap-4 border border-[var(--border-bright)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="mono text-[10.5px] font-bold uppercase tracking-wider text-amber-400 inline-flex items-center gap-1.5">
              <span className="material-symbols-outlined text-[15px]">bolt</span>
              <span>Pareto 80/20 Rule · High-Yield Exam Rescue</span>
            </div>
            <h2 className="font-display text-xl font-bold text-[var(--on-surface)] m-0 mt-0.5">
              {totalDays} Days · {subjects.length} Subjects → Target {targetMarks}/70 Marks
            </h2>
            <p className="text-xs text-[var(--on-surface-dim)] m-0 mt-1">
              Cuts every subject down to the top ~20% repeated PYQ topics that typically cover ~80% of passing &amp; merit marks—plus explicitly shows what to skip.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-[var(--surface-mid)] border border-[var(--border)] flex items-center justify-center text-[var(--on-surface-dim)] cursor-pointer shrink-0"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>

        {!plan ? (
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-semibold text-[var(--on-surface)]">University</span>
                <input
                  value={university}
                  onChange={(e) => setUniversity(e.target.value)}
                  placeholder="AKTU / KU / DU"
                  className="sp-input px-3 py-2 text-xs rounded-xl"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-semibold text-[var(--on-surface)]">Days Left</span>
                <input
                  type="number"
                  min={1}
                  max={60}
                  value={totalDays}
                  onChange={(e) => setTotalDays(Math.max(1, Math.min(60, Number(e.target.value) || 10)))}
                  className="sp-input px-3 py-2 text-xs rounded-xl"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-semibold text-[var(--on-surface)]">Hours / Day</span>
                <input
                  type="number"
                  min={1}
                  max={14}
                  value={dailyStudyHours}
                  onChange={(e) => setDailyStudyHours(Math.max(1, Math.min(14, Number(e.target.value) || 6)))}
                  className="sp-input px-3 py-2 text-xs rounded-xl"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-semibold text-[var(--on-surface)]">Target ({targetMarks}/70)</span>
                <input
                  type="range"
                  min={30}
                  max={65}
                  value={targetMarks}
                  onChange={(e) => setTargetMarks(Number(e.target.value))}
                  className="mt-2"
                />
              </label>
            </div>

            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-semibold text-[var(--on-surface)]">Course / Branch</span>
              <input
                value={course}
                onChange={(e) => setCourse(e.target.value)}
                placeholder="B.Tech CSE / BCA / B.Sc CS"
                className="sp-input px-3 py-2 text-xs rounded-xl"
              />
            </label>

            {/* Subjects Priority List */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[var(--on-surface)]">
                  Subjects ({subjects.length}/10) — Weak gets +35% more hours
                </span>
              </div>
              <div className="flex flex-col gap-1.5 max-h-56 overflow-y-auto pr-1">
                {subjects.map((sub, i) => (
                  <div
                    key={`${sub.name}-${i}`}
                    className="p-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface-mid)]/75 flex items-center justify-between gap-2"
                  >
                    <span className="text-xs font-semibold text-[var(--on-surface)] truncate flex-1">{sub.name}</span>
                    <div className="flex items-center gap-1 shrink-0">
                      {(['weak', 'medium', 'strong'] as const).map((p) => (
                        <button
                          key={p}
                          type="button"
                          onClick={() => updatePriority(i, p)}
                          className={`px-2 py-0.5 rounded-md mono text-[10px] font-bold border cursor-pointer capitalize ${
                            sub.priority === p
                              ? p === 'weak'
                                ? 'bg-rose-500/20 text-rose-300 border-rose-400/40'
                                : p === 'medium'
                                  ? 'bg-amber-500/20 text-amber-300 border-amber-400/40'
                                  : 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40'
                              : 'bg-transparent text-[var(--on-surface-dim)] border-[var(--border)]'
                          }`}
                        >
                          {p}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => removeSubject(i)}
                        className="w-6 h-6 rounded flex items-center justify-center text-[var(--on-surface-dim)] hover:text-[var(--error)] bg-transparent border-0 cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[15px]">close</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex gap-2 mt-1">
                <input
                  value={newSubject}
                  onChange={(e) => setNewSubject(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      addSubject()
                    }
                  }}
                  placeholder="Add another subject (e.g., Compiler Design, Discrete Math)..."
                  className="sp-input flex-1 px-3 py-2 text-xs rounded-xl"
                />
                <button type="button" onClick={addSubject} className="sp-btn-secondary px-3.5 py-2 text-xs font-semibold cursor-pointer">
                  + Add
                </button>
              </div>
            </div>

            {error && <div className="text-xs text-[var(--error)]">{error}</div>}

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--border)] flex-wrap">
              <button
                type="button"
                disabled={busy}
                onClick={() => runRescue(false)}
                className="sp-btn-secondary px-4 py-2.5 text-xs font-semibold cursor-pointer"
              >
                {busy ? 'Generating...' : 'Preview 80/20 Plan'}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => runRescue(true)}
                className="sp-btn-primary px-5 py-2.5 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px]">{busy ? 'hourglass_top' : 'bolt'}</span>
                <span>{busy ? 'Optimizing Syllabus...' : 'Build & Save Rescue Plan (+35 XP)'}</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {/* Summary Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {[
                ['Total Budget', `${plan.totalAvailableHours}h`],
                ['Target Score', `${plan.targetMarks}/70`],
                ['Subjects', `${plan.subjects.length}`],
                ['Rev. Buffer', `${plan.reservedRevisionDays}d`],
              ].map(([k, v]) => (
                <div key={k} className="p-2.5 rounded-xl bg-[var(--surface-mid)] border border-[var(--border)] text-center">
                  <div className="mono text-base font-extrabold text-[var(--primary)]">{v}</div>
                  <div className="text-[10px] text-[var(--on-surface-dim)]">{k}</div>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setViewTab('topics')}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                    viewTab === 'topics'
                      ? 'border-[var(--border-bright)] bg-[var(--primary-bg)] text-[var(--primary)]'
                      : 'border-[var(--border)] bg-[var(--surface-mid)] text-[var(--on-surface-dim)]'
                  }`}
                >
                  Must-Do vs Skip ({plan.subjects.length})
                </button>
                <button
                  type="button"
                  onClick={() => setViewTab('schedule')}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                    viewTab === 'schedule'
                      ? 'border-[var(--border-bright)] bg-[var(--primary-bg)] text-[var(--primary)]'
                      : 'border-[var(--border)] bg-[var(--surface-mid)] text-[var(--on-surface-dim)]'
                  }`}
                >
                  Day-by-Day Timetable ({plan.days.length}d)
                </button>
              </div>
              <button
                type="button"
                onClick={() => setPlan(null)}
                className="mono text-[11px] font-semibold text-[var(--primary)] bg-transparent border-0 cursor-pointer hover:underline"
              >
                Edit inputs
              </button>
            </div>

            {viewTab === 'topics' ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {plan.subjects.map((sp: any) => (
                  <div key={sp.name} className="p-3.5 rounded-xl border border-[var(--border)] bg-[var(--surface-mid)]/70 flex flex-col gap-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-xs sm:text-sm font-bold text-[var(--on-surface)]">{sp.name}</div>
                        <div className="mono text-[10px] text-[var(--primary)]">
                          {sp.allocatedHours}h · Target {sp.estimatedMarksCoverage}
                        </div>
                      </div>
                      {sp.recommendedPlaylist?.url && (
                        <a
                          href={sp.recommendedPlaylist.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mono text-[10px] font-bold text-[var(--primary)] hover:underline shrink-0"
                        >
                          One-Shot ↗
                        </a>
                      )}
                    </div>

                    <div className="text-[10.5px] font-bold text-emerald-400 uppercase tracking-wider mt-1">
                      Must-Do (High-Yield 20%)
                    </div>
                    <ul className="m-0 pl-4 text-[11px] text-[var(--on-surface)] flex flex-col gap-1">
                      {(sp.mustDoTopics || []).map((t: any, ti: number) => (
                        <li key={ti}>
                          <strong>{t.unit}:</strong> {t.topic}{' '}
                          <span className="mono text-[9.5px] text-amber-300">(~{t.expectedMarks}m)</span>
                        </li>
                      ))}
                    </ul>

                    {sp.skipForNow?.length > 0 && (
                      <>
                        <div className="text-[10.5px] font-bold text-rose-300 uppercase tracking-wider mt-1">
                          Skip For Now (Low ROI)
                        </div>
                        <ul className="m-0 pl-4 text-[11px] text-[var(--on-surface-dim)] flex flex-col gap-0.5 line-through">
                          {sp.skipForNow.map((sk: string, si: number) => (
                            <li key={si}>{sk}</li>
                          ))}
                        </ul>
                      </>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                {plan.days.map((d: any) => (
                  <div
                    key={d.day}
                    className={`p-3 rounded-xl border ${
                      d.isRevisionDay
                        ? 'border-amber-400/40 bg-amber-500/10'
                        : 'border-[var(--border)] bg-[var(--surface-mid)]/75'
                    }`}
                  >
                    <div className="mono text-xs font-bold text-[var(--primary)] mb-1.5">{d.label}</div>
                    <div className="flex flex-col gap-1.5">
                      {d.subjects.map((s: any, si: number) => (
                        <div key={si} className="text-xs text-[var(--on-surface)] flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                          <span>
                            <strong>{s.name}</strong> ({Math.round(s.minutes / 60 * 10) / 10}h) — {s.focusTopics.slice(0, 2).join(' · ')}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--border)]">
              <button
                type="button"
                disabled={busy}
                onClick={() => runRescue(true)}
                className="sp-btn-primary px-5 py-2.5 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px]">bookmark_add</span>
                <span>{busy ? 'Saving...' : 'Save as Active Exam Roadmap (+35 XP)'}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body
  )
}
