import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { api } from '../services/api'
import { useApp } from '../hooks/AppContext'
import { sound } from '../utils/sound'
import { triggerConfetti } from '../utils/confetti'
import { emitXpToast } from '../utils/viewTransition'

type Priority = 'weak' | 'medium' | 'strong'

interface SubjectEntry {
  name: string
  priority: Priority
  isBacklog?: boolean
}

const SEMESTER_PRESETS: Record<string, SubjectEntry[]> = {
  'Sem 1': [
    { name: 'Engineering Mathematics I (M1)', priority: 'weak' },
    { name: 'Engineering Physics', priority: 'medium' },
    { name: 'Programming for Problem Solving (C)', priority: 'medium' },
    { name: 'Basic Electrical Engineering', priority: 'weak' },
    { name: 'Environment & Ecology', priority: 'strong' },
  ],
  'Sem 2': [
    { name: 'Engineering Mathematics II (M2)', priority: 'weak' },
    { name: 'Engineering Chemistry', priority: 'medium' },
    { name: 'Fundamentals of Electronics', priority: 'medium' },
    { name: 'Fundamentals of Mechanical Engg', priority: 'medium' },
    { name: 'Soft Skills', priority: 'strong' },
  ],
  'Sem 3': [
    { name: 'Mathematics IV (M4)', priority: 'weak' },
    { name: 'Discrete Structures & Theory of Logic (DSTL)', priority: 'weak' },
    { name: 'Computer Organization & Architecture (COA)', priority: 'medium' },
    { name: 'Python Programming', priority: 'medium' },
    { name: 'Technical Communication (TC)', priority: 'strong' },
    { name: 'Data Structures (DS)', priority: 'weak' },
  ],
  'Sem 4': [
    { name: 'Operating Systems (OS)', priority: 'weak' },
    { name: 'Theory of Automata & Formal Languages (TAFL)', priority: 'weak' },
    { name: 'Microprocessor', priority: 'medium' },
    { name: 'Universal Human Values (UHV)', priority: 'strong' },
    { name: 'Sensor & Instrumentation', priority: 'medium' },
  ],
  'Sem 5': [
    { name: 'Database Management System (DBMS)', priority: 'medium' },
    { name: 'Compiler Design', priority: 'weak' },
    { name: 'Design & Analysis of Algorithms (DAA)', priority: 'weak' },
    { name: 'Web Technology', priority: 'medium' },
    { name: 'Constitution of India', priority: 'strong' },
  ],
  'Sem 6': [
    { name: 'Computer Networks (CN)', priority: 'medium' },
    { name: 'Software Engineering', priority: 'strong' },
    { name: 'Software Project Management', priority: 'medium' },
    { name: 'Big Data / Machine Learning', priority: 'weak' },
    { name: 'Cloud Computing', priority: 'medium' },
  ],
  'Sem 7': [
    { name: 'Artificial Intelligence', priority: 'medium' },
    { name: 'Cryptography & Network Security', priority: 'weak' },
    { name: 'Distributed Systems', priority: 'weak' },
  ],
  'Sem 8': [
    { name: 'Project & Viva Prep', priority: 'medium' },
    { name: 'Rural Development / Open Elective', priority: 'strong' },
  ],
}

const BACKLOG_QUICK_ADDS = [
  'Mathematics I (M1)',
  'Mathematics II (M2)',
  'Physics',
  'Basic Electrical (BEE)',
  'C Programming (PPS)',
]

function normalizeSemester(raw?: string | null): string {
  const s = String(raw || '')
  const m = s.match(/([1-8])/)
  return m ? `Sem ${m[1]}` : 'Sem 3'
}

export default function ExamRescueModal({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate()
  const { registerCustomGoal, profile, updateProfile } = useApp()

  const initialSem = normalizeSemester(profile?.semester)
  const [university, setUniversity] = useState('AKTU')
  const [course, setCourse] = useState('B.Tech CSE')
  const [semester, setSemester] = useState(initialSem)
  const [totalDays, setTotalDays] = useState(10)
  const [dailyStudyHours, setDailyStudyHours] = useState(6)
  const [targetMarks, setTargetMarks] = useState(48)
  const [subjects, setSubjects] = useState<SubjectEntry[]>(() => SEMESTER_PRESETS[initialSem] || SEMESTER_PRESETS['Sem 3'])
  const [newSubject, setNewSubject] = useState('')
  const [newBacklog, setNewBacklog] = useState('')

  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [plan, setPlan] = useState<any | null>(null)
  const [viewTab, setViewTab] = useState<'topics' | 'schedule'>('topics')
  const [expandedKey, setExpandedKey] = useState<string | null>(null)
  const [videoMap, setVideoMap] = useState<Record<string, any[]>>({})
  const [loadingVideoKey, setLoadingVideoKey] = useState<string | null>(null)
  const [doneKeys, setDoneKeys] = useState<Record<string, boolean>>(() => {
    try {
      return JSON.parse(localStorage.getItem('smartprep_rescue_done_v1') || '{}')
    } catch {
      return {}
    }
  })

  async function toggleExpandTopic(key: string, subjectName: string, topicName: string) {
    sound.playPop()
    if (expandedKey === key) {
      setExpandedKey(null)
      return
    }
    setExpandedKey(key)
    if (videoMap[key]) return
    setLoadingVideoKey(key)
    try {
      const res = await api.findTopicVideos({
        subject: subjectName,
        topic: topicName,
        university: university.trim() || 'AKTU',
      })
      if (res?.success && Array.isArray(res.data?.videos)) {
        setVideoMap((prev) => ({ ...prev, [key]: res.data!.videos }))
      }
    } catch {
      setVideoMap((prev) => ({
        ...prev,
        [key]: [
          {
            videoId: null,
            title: `${topicName} — ${subjectName}`,
            channelName: 'YouTube Search',
            url: `https://www.youtube.com/results?search_query=${encodeURIComponent(`${topicName} ${subjectName} ${university} lecture`)}`,
            durationMinutes: null,
          },
        ],
      }))
    } finally {
      setLoadingVideoKey(null)
    }
  }

  function toggleTopicDone(key: string, topicName: string) {
    sound.playPop()
    setDoneKeys((prev) => {
      const nextVal = !prev[key]
      const next = { ...prev, [key]: nextVal }
      try {
        localStorage.setItem('smartprep_rescue_done_v1', JSON.stringify(next))
      } catch {
        // ignore
      }
      if (nextVal) {
        sound.playSuccess()
        emitXpToast(10, `Completed: ${topicName.slice(0, 26)}`)
      }
      return next
    })
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  function switchSemester(nextSem: string) {
    sound.playPop()
    setSemester(nextSem)
    const preset = SEMESTER_PRESETS[nextSem] || []
    const existingBacklogs = subjects.filter((s) => s.isBacklog)
    setSubjects([...preset, ...existingBacklogs].slice(0, 10))
    void updateProfile({ semester: nextSem })
  }

  function addSubject(name?: string, isBacklog = false) {
    const clean = (name ?? (isBacklog ? newBacklog : newSubject)).trim()
    if (clean.length < 2 || subjects.length >= 10) return
    if (subjects.some((s) => s.name.toLowerCase() === clean.toLowerCase())) return
    sound.playPop()
    setSubjects((prev) => [
      ...prev,
      { name: clean, priority: isBacklog ? 'weak' : 'medium', isBacklog },
    ])
    if (isBacklog) setNewBacklog('')
    else setNewSubject('')
  }

  function updatePriority(idx: number, priority: Priority) {
    sound.playPop()
    setSubjects((prev) => prev.map((s, i) => (i === idx ? { ...s, priority } : s)))
  }

  function toggleBacklog(idx: number) {
    sound.playPop()
    setSubjects((prev) =>
      prev.map((s, i) =>
        i === idx
          ? { ...s, isBacklog: !s.isBacklog, priority: !s.isBacklog ? 'weak' : s.priority }
          : s
      )
    )
  }

  function removeSubject(idx: number) {
    sound.playPop()
    setSubjects((prev) => prev.filter((_, i) => i !== idx))
  }

  async function runRescue(saveAsGoal: boolean) {
    if (subjects.length === 0) {
      setError('Add at least 1 subject or backlog paper.')
      return
    }
    setError('')
    setBusy(true)
    sound.playPop()
    try {
      const payloadSubjects = subjects.map((s) => ({
        name: s.isBacklog ? `${s.name} [BACKLOG]` : s.name,
        priority: s.isBacklog ? 'weak' : s.priority,
      }))
      const res = await api.generateExamRescue({
        university: university.trim() || 'AKTU',
        course: `${course.trim() || 'B.Tech CSE'} · ${semester}`,
        totalDays,
        dailyStudyHours,
        targetMarks,
        saveAsGoal,
        subjects: payloadSubjects,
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
              <span>Pareto 80/20 Rule · {semester} + Backlogs</span>
            </div>
            <h2 className="font-display text-xl font-bold text-[var(--on-surface)] m-0 mt-0.5">
              {totalDays} Days · {subjects.length} Subjects → Target {targetMarks}/70 Marks
            </h2>
            <p className="text-xs text-[var(--on-surface-dim)] m-0 mt-1">
              Pick your semester to auto-load subjects, add any back/backlog paper (gets top priority hours), and customize everything freely.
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
            {/* Semester Selector Pills */}
            <div className="flex flex-col gap-1.5">
              <span className="text-[11px] font-semibold text-[var(--on-surface)]">Your Semester</span>
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {Object.keys(SEMESTER_PRESETS).map((sem) => (
                  <button
                    key={sem}
                    type="button"
                    onClick={() => switchSemester(sem)}
                    className={`shrink-0 px-3 py-1.5 rounded-lg border mono text-[11px] font-bold cursor-pointer transition-colors ${
                      semester === sem
                        ? 'border-[var(--border-bright)] bg-[var(--primary-bg)] text-[var(--primary)]'
                        : 'border-[var(--border)] bg-[var(--surface-mid)] text-[var(--on-surface-dim)]'
                    }`}
                  >
                    {sem}
                  </button>
                ))}
              </div>
            </div>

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

            {/* Subjects & Backlogs List */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-xs font-bold text-[var(--on-surface)]">
                  Subjects &amp; Backlogs ({subjects.length}/10) — Weak / Back gets +35% hours
                </span>
                <button
                  type="button"
                  onClick={() => {
                    sound.playPop()
                    setSubjects([])
                  }}
                  className="mono text-[10.5px] font-semibold text-[var(--on-surface-dim)] hover:text-[var(--error)] bg-transparent border-0 cursor-pointer"
                >
                  Clear all
                </button>
              </div>

              <div className="flex flex-col gap-1.5 max-h-56 overflow-y-auto pr-1">
                {subjects.map((sub, i) => (
                  <div
                    key={`${sub.name}-${i}`}
                    className={`p-2.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                      sub.isBacklog
                        ? 'border-rose-400/50 bg-rose-500/10'
                        : 'border-[var(--border)] bg-[var(--surface-mid)]/75'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      {sub.isBacklog && (
                        <span className="shrink-0 mono text-[9.5px] font-bold px-1.5 py-0.5 rounded bg-rose-500/25 text-rose-200 border border-rose-400/40">
                          BACK
                        </span>
                      )}
                      <span className="text-xs font-semibold text-[var(--on-surface)] truncate">{sub.name}</span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0 flex-wrap">
                      <button
                        type="button"
                        onClick={() => toggleBacklog(i)}
                        className={`px-2 py-0.5 rounded-md mono text-[10px] font-bold border cursor-pointer ${
                          sub.isBacklog
                            ? 'bg-rose-500/30 text-rose-100 border-rose-400/50'
                            : 'bg-transparent text-[var(--on-surface-dim)] border-[var(--border)]'
                        }`}
                        title="Toggle Back / Backlog paper"
                      >
                        Back
                      </button>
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

              {/* Add Regular Subject */}
              <div className="flex gap-2 mt-1">
                <input
                  value={newSubject}
                  onChange={(e) => setNewSubject(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      addSubject(undefined, false)
                    }
                  }}
                  placeholder="Add custom subject (e.g., M4, DSTL, COA, Python, TC, DS)..."
                  className="sp-input flex-1 px-3 py-2 text-xs rounded-xl"
                />
                <button type="button" onClick={() => addSubject(undefined, false)} className="sp-btn-secondary px-3.5 py-2 text-xs font-semibold cursor-pointer shrink-0">
                  + Subject
                </button>
              </div>

              {/* Dedicated Back / Backlog Paper Box */}
              <div className="p-3 rounded-xl border border-rose-400/35 bg-rose-500/8 flex flex-col gap-2">
                <div className="text-[11px] font-bold text-rose-300 flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-[15px]">replay</span>
                  <span>Have a Back / Backlog Paper? Add it here (gets top priority)</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {BACKLOG_QUICK_ADDS.map((b) => (
                    <button
                      key={b}
                      type="button"
                      onClick={() => addSubject(b, true)}
                      className="px-2 py-1 rounded-full border border-rose-400/35 bg-rose-500/15 hover:bg-rose-500/25 mono text-[10px] font-semibold text-rose-200 cursor-pointer"
                    >
                      + {b}
                    </button>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    value={newBacklog}
                    onChange={(e) => setNewBacklog(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault()
                        addSubject(undefined, true)
                      }
                    }}
                    placeholder="Or type any backlog subject..."
                    className="sp-input flex-1 px-3 py-1.5 text-xs rounded-xl"
                  />
                  <button type="button" onClick={() => addSubject(undefined, true)} className="sp-btn-secondary px-3 py-1.5 text-xs font-semibold cursor-pointer shrink-0 border-rose-400/40 text-rose-200">
                    + Add Back
                  </button>
                </div>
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
              <div className="grid grid-cols-1 gap-3">
                {plan.subjects.map((sp: any) => {
                  const topics: any[] = sp.mustDoTopics || []
                  const doneCount = topics.filter((t, ti) => doneKeys[`${sp.name}::${ti}::${t.topic}`]).length
                  const pct = topics.length ? Math.round((doneCount / topics.length) * 100) : 0
                  return (
                    <div key={sp.name} className="p-3.5 rounded-xl border border-[var(--border)] bg-[var(--surface-mid)]/70 flex flex-col gap-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <div className="text-xs sm:text-sm font-bold text-[var(--on-surface)]">{sp.name}</div>
                            <span className="mono text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-400/35">
                              {doneCount}/{topics.length} done ({pct}%)
                            </span>
                          </div>
                          <div className="mono text-[10px] text-[var(--primary)] mt-0.5">
                            {sp.allocatedHours}h budget · Target {sp.estimatedMarksCoverage}
                          </div>
                          <div className="h-1.5 rounded-full bg-black/30 overflow-hidden mt-1.5">
                            <div className="h-full bg-emerald-400 transition-all duration-300" style={{ width: `${pct}%` }} />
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

                      <div className="text-[10.5px] font-bold text-emerald-400 uppercase tracking-wider">
                        Must-Do High-Yield Topics (Tap any topic for exact YouTube lecture)
                      </div>

                      <div className="flex flex-col gap-1.5">
                        {topics.map((t: any, ti: number) => {
                          const key = `${sp.name}::${ti}::${t.topic}`
                          const isOpen = expandedKey === key
                          const isDone = Boolean(doneKeys[key])
                          const vids = videoMap[key] || []
                          const isLoadingVid = loadingVideoKey === key
                          return (
                            <div
                              key={key}
                              className={`rounded-xl border transition-colors ${
                                isDone
                                  ? 'border-emerald-400/40 bg-emerald-500/10'
                                  : isOpen
                                    ? 'border-[var(--border-bright)] bg-[var(--primary-bg)]/40'
                                    : 'border-[var(--border)] bg-[var(--surface-low)]/75'
                              }`}
                            >
                              <div className="flex items-center gap-2 p-2.5">
                                <input
                                  type="checkbox"
                                  checked={isDone}
                                  onChange={() => toggleTopicDone(key, t.topic)}
                                  className="cursor-pointer shrink-0"
                                  aria-label={`Mark ${t.topic} complete`}
                                />
                                <button
                                  type="button"
                                  onClick={() => toggleExpandTopic(key, sp.name, t.topic)}
                                  className="flex-1 min-w-0 text-left flex items-center justify-between gap-2 bg-transparent border-0 p-0 cursor-pointer"
                                >
                                  <div className="min-w-0">
                                    <div className={`text-xs font-semibold leading-snug ${isDone ? 'line-through text-[var(--on-surface-dim)]' : 'text-[var(--on-surface)]'}`}>
                                      <span className="mono text-[10px] text-[var(--primary)] mr-1">{t.unit}:</span>
                                      {t.topic}
                                    </div>
                                    <div className="mono text-[9.5px] text-[var(--on-surface-dim)] mt-0.5">
                                      {t.questionType} · ~{t.expectedMarks} marks · {t.estMinutes}m
                                    </div>
                                  </div>
                                  <span className="material-symbols-outlined text-[18px] text-[var(--primary)] shrink-0">
                                    {isOpen ? 'expand_less' : 'expand_more'}
                                  </span>
                                </button>
                              </div>

                              {isOpen && (
                                <div className="px-3 pb-3 pt-1 border-t border-[var(--border)]/60 flex flex-col gap-2">
                                  {t.subTopics?.length > 0 && (
                                    <div>
                                      <div className="mono text-[9.5px] font-bold uppercase text-[var(--primary)] mb-1">
                                        Sub-Topics to Cover:
                                      </div>
                                      <ul className="m-0 pl-4 text-[11px] text-[var(--on-surface)] flex flex-col gap-0.5">
                                        {t.subTopics.map((st: string, si: number) => (
                                          <li key={si}>{st}</li>
                                        ))}
                                      </ul>
                                    </div>
                                  )}

                                  {t.examTip && (
                                    <div className="text-[11px] text-amber-200 bg-amber-500/10 border border-amber-400/25 rounded-lg px-2.5 py-1.5">
                                      <strong>Scoring Tip:</strong> {t.examTip}
                                    </div>
                                  )}

                                  <div>
                                    <div className="mono text-[9.5px] font-bold uppercase text-emerald-400 mb-1">
                                      Exact YouTube Lecture:
                                    </div>
                                    {isLoadingVid ? (
                                      <div className="text-[11px] text-[var(--on-surface-dim)] py-1">
                                        Finding the best YouTube lecture for this topic...
                                      </div>
                                    ) : (
                                      <div className="flex flex-col gap-1.5">
                                        {vids.map((v: any, vi: number) => (
                                          <a
                                            key={vi}
                                            href={v.url}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="p-2 rounded-lg border border-[var(--border-bright)]/50 bg-black/25 hover:border-[var(--primary)] flex items-center justify-between gap-2 no-underline"
                                          >
                                            <div className="min-w-0">
                                              <div className="text-[11px] font-semibold text-[var(--on-surface)] truncate">
                                                {v.title}
                                              </div>
                                              <div className="mono text-[9.5px] text-[var(--on-surface-dim)]">
                                                {v.channelName}{v.durationMinutes ? ` · ${v.durationMinutes} min` : ''}
                                              </div>
                                            </div>
                                            <span className="shrink-0 mono text-[10px] font-bold px-2.5 py-1 rounded-md bg-[var(--primary)] text-white inline-flex items-center gap-0.5">
                                              <span>Watch</span>
                                              <span className="material-symbols-outlined text-[12px]">open_in_new</span>
                                            </span>
                                          </a>
                                        ))}
                                      </div>
                                    )}
                                  </div>

                                  <div className="flex justify-end pt-1">
                                    <button
                                      type="button"
                                      onClick={() => toggleTopicDone(key, t.topic)}
                                      className={`${isDone ? 'sp-btn-secondary' : 'sp-btn-primary'} px-3 py-1.5 text-[11px] font-semibold cursor-pointer inline-flex items-center gap-1`}
                                    >
                                      <span className="material-symbols-outlined text-[14px]">
                                        {isDone ? 'undo' : 'check_circle'}
                                      </span>
                                      <span>{isDone ? 'Undo Complete' : 'Mark Topic Complete (+10 XP)'}</span>
                                    </button>
                                  </div>
                                </div>
                              )}
                            </div>
                          )
                        })}
                      </div>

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
                  )
                })}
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
