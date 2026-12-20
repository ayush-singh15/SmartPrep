import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../services/api'
import { useApp } from '../hooks/AppContext'
import { sound } from '../utils/sound'
import { emitXpToast } from '../utils/viewTransition'

const PRACTICE_BADGE: Record<string, { label: string; cls: string }> = {
  'short-2m': { label: '2-Mark Short', cls: 'bg-sky-500/15 text-sky-300 border-sky-400/30' },
  'long-10m': { label: '10-Mark PYQ', cls: 'bg-amber-500/15 text-amber-300 border-amber-400/30' },
  mcq: { label: 'MCQ Recall', cls: 'bg-purple-500/15 text-purple-300 border-purple-400/30' },
  coding: { label: 'Coding', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30' },
  case: { label: 'Applied Task', cls: 'bg-[var(--primary-bg)] text-[var(--primary)] border-[var(--border-bright)]' },
}

export default function DailyPlaylistPlanner({ goal }: { goal: any }) {
  const navigate = useNavigate()
  const { updateCustomGoalPlan, addPracticeQuestion } = useApp()
  const plan = goal?.dailyPlan
  const days: any[] = Array.isArray(plan?.days) ? plan.days : []

  const firstIncompleteIdx = Math.max(
    0,
    days.findIndex((d) => !(plan?.completedDays || []).includes(d.day))
  )
  const [selectedDay, setSelectedDay] = useState<number>(days[firstIncompleteIdx]?.day || 1)
  const [actualMinutes, setActualMinutes] = useState('')
  const [saving, setSaving] = useState(false)
  const [queuedIds, setQueuedIds] = useState<Record<string, boolean>>({})

  if (!plan || days.length === 0) return null

  const activeDay = days.find((d) => d.day === selectedDay) || days[0]
  const completedDays = new Set<number>(plan.completedDays || [])
  const completedLectures = new Set<string>(plan.completedLectureIds || [])
  const revisedDays = new Set<number>(plan.revisionCompletedDays || [])

  const isDayDone = completedDays.has(activeDay.day)
  const isRevised = revisedDays.has(activeDay.day)

  async function syncProgress(payload: {
    toggleLectureId?: string
    markRevisionDay?: number
    toggleCompleteDay?: number
    actualMinutesSpent?: number
  }) {
    setSaving(true)
    try {
      const res = await api.updateCustomGoalDayProgress(goal.id, payload)
      if (res?.success && res.data?.dailyPlan) {
        updateCustomGoalPlan(goal.id, res.data.dailyPlan, res.data.overallPercent)
        if (res.data.xpAwarded > 0) {
          sound.playSuccess()
          emitXpToast(res.data.xpAwarded, `Day ${payload.toggleCompleteDay} Complete!`)
        }
      }
    } catch {
      // Keep UI responsive
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Playlist & Exam Countdown Summary */}
      <div className="sp-card p-4 sm:p-5 flex flex-col gap-3 border border-[var(--border-bright)]/60">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="mono text-[10.5px] font-bold px-2.5 py-0.5 rounded-full bg-[var(--primary-bg)] text-[var(--primary)] border border-[var(--border-bright)]">
                {goal.kind === 'UNIVERSITY_EXAM' ? `${goal.university || 'University'} Exam Mode` : 'Playlist Daily Plan'}
              </span>
              {plan.daysAvailable && (
                <span className="mono text-[10.5px] font-bold px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-400/35">
                  Exam in {plan.daysAvailable}d
                </span>
              )}
              {plan.userPacingFactor && plan.userPacingFactor !== 1 && (
                <span className="mono text-[10px] px-2 py-0.5 rounded-full bg-[var(--surface-mid)] text-[var(--on-surface-dim)] border border-[var(--border)]">
                  Adaptive Pace: {plan.userPacingFactor}x
                </span>
              )}
            </div>
            <div className="text-sm font-bold text-[var(--on-surface)] mt-1.5 truncate">
              {plan.playlistTitle || `${goal.title} Curated Schedule`}
            </div>
            <div className="mono text-[11px] text-[var(--on-surface-dim)] mt-0.5">
              {plan.totalLectures} lectures · ~{plan.totalHours}h watch · {days.length} paced days · Rec: {(plan.recommendedDailyMinutes / 60).toFixed(1)}h/day
            </div>
          </div>

          {plan.playlistUrl && (
            <a
              href={plan.playlistUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="sp-btn-secondary px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
            >
              <span className="material-symbols-outlined text-[15px] text-[var(--primary)]">smart_display</span>
              <span>Open Playlist</span>
            </a>
          )}
        </div>

        {plan.paceWarning && (
          <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-400/35 text-xs text-amber-200 flex items-start gap-2">
            <span className="material-symbols-outlined text-[17px] shrink-0 mt-0.5">warning</span>
            <span>{plan.paceWarning}</span>
          </div>
        )}
      </div>

      {/* Day Selector Strip */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {days.map((d) => {
          const done = completedDays.has(d.day)
          const active = d.day === activeDay.day
          return (
            <button
              key={d.day}
              type="button"
              onClick={() => {
                sound.playPop()
                setSelectedDay(d.day)
              }}
              className={`shrink-0 px-3 py-2 rounded-xl border mono text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                active
                  ? 'border-[var(--border-bright)] bg-[var(--primary-bg)] text-[var(--primary)]'
                  : done
                    ? 'border-emerald-400/40 bg-emerald-500/10 text-emerald-300'
                    : 'border-[var(--border)] bg-[var(--surface-low)] text-[var(--on-surface-dim)]'
              }`}
            >
              {done && <span className="material-symbols-outlined text-[14px]">check_circle</span>}
              <span>{d.isRevisionDay ? `D${d.day} Rev` : `Day ${d.day}`}</span>
            </button>
          )
        })}
      </div>

      {/* Active Day Card */}
      <div className="sp-card p-5 flex flex-col gap-5">
        <div className="flex items-start justify-between gap-3 flex-wrap pb-3 border-b border-[var(--border)]">
          <div>
            <div className="mono text-[10.5px] font-bold uppercase tracking-wider text-[var(--primary)]">
              {activeDay.label} · {activeDay.unitOrStageTitle}
            </div>
            <div className="mono text-xs text-[var(--on-surface-dim)] mt-1">
              Watch {activeDay.watchMinutes}m · Practice {activeDay.practiceMinutes}m · Revise {activeDay.revisionMinutes}m
            </div>
          </div>
          <span
            className={`mono text-[10.5px] font-bold px-2.5 py-1 rounded-full border ${
              isDayDone
                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/40'
                : 'bg-[var(--surface-mid)] text-[var(--on-surface-dim)] border-[var(--border)]'
            }`}
          >
            {isDayDone ? 'COMPLETED' : 'IN PROGRESS'}
          </span>
        </div>

        {/* Pre-Day Active Recall Revision Gate */}
        {activeDay.revisionPrompts?.length > 0 && (
          <div className="p-3.5 rounded-xl bg-sky-500/10 border border-sky-400/30 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="text-xs font-bold text-sky-300 inline-flex items-center gap-1.5">
                <span className="material-symbols-outlined text-[16px]">history_edu</span>
                <span>Revise Before Starting Today ({activeDay.revisionMinutes}m)</span>
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={() => {
                  sound.playPop()
                  syncProgress({ markRevisionDay: activeDay.day })
                }}
                className={`px-2.5 py-1 rounded-lg mono text-[10.5px] font-bold border cursor-pointer ${
                  isRevised
                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40'
                    : 'bg-[var(--surface-low)] text-sky-300 border-sky-400/40'
                }`}
              >
                {isRevised ? '✓ Revised' : 'Mark Revised'}
              </button>
            </div>
            <ul className="m-0 pl-4 text-xs text-[var(--on-surface)] flex flex-col gap-1">
              {activeDay.revisionPrompts.map((p: string, i: number) => (
                <li key={i}>{p}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Ordered Lectures to Watch */}
        {activeDay.lectures?.length > 0 && (
          <div className="flex flex-col gap-2">
            <div className="text-xs font-bold text-[var(--on-surface)] inline-flex items-center gap-1.5">
              <span className="material-symbols-outlined text-[17px] text-[var(--primary)]">play_circle</span>
              <span>Lectures to Watch ({activeDay.lectures.length})</span>
            </div>
            {activeDay.lectures.map((lec: any) => {
              const checked = completedLectures.has(lec.videoId)
              return (
                <div
                  key={lec.videoId}
                  className={`p-3 rounded-xl border flex items-center justify-between gap-3 transition-colors ${
                    checked
                      ? 'border-emerald-400/40 bg-emerald-500/8'
                      : 'border-[var(--border)] bg-[var(--surface-mid)]/75'
                  }`}
                >
                  <label className="flex items-center gap-2.5 min-w-0 flex-1 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => {
                        sound.playPop()
                        syncProgress({ toggleLectureId: lec.videoId })
                      }}
                    />
                    <span className={`text-xs sm:text-[13px] truncate ${checked ? 'line-through text-[var(--on-surface-dim)]' : 'text-[var(--on-surface)] font-medium'}`}>
                      #{lec.index} {lec.title}
                    </span>
                  </label>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="mono text-[10.5px] text-[var(--on-surface-dim)]">{lec.durationMinutes}m</span>
                    <a
                      href={lec.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mono text-[11px] font-bold text-[var(--primary)] hover:underline inline-flex items-center gap-0.5"
                    >
                      <span>Watch</span>
                      <span className="material-symbols-outlined text-[13px]">open_in_new</span>
                    </a>
                  </div>
                </div>
              )
            })}
          </div>
        )}

        {/* Matched Daily Practice */}
        {activeDay.practiceQuestions?.length > 0 && (
          <div className="flex flex-col gap-2">
            <div className="text-xs font-bold text-[var(--on-surface)] inline-flex items-center gap-1.5">
              <span className="material-symbols-outlined text-[17px] text-[var(--primary)]">quiz</span>
              <span>Matched Practice ({activeDay.practiceMinutes}m)</span>
            </div>
            {activeDay.practiceQuestions.map((q: any) => {
              const badge = PRACTICE_BADGE[q.kind] || PRACTICE_BADGE.case
              const queued = queuedIds[q.id]
              return (
                <div
                  key={q.id}
                  className="p-3 rounded-xl border border-[var(--border)] bg-[var(--surface-mid)]/65 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                >
                  <div className="min-w-0">
                    <span className={`inline-block mono text-[9.5px] font-bold px-2 py-0.5 rounded-full border mb-1 ${badge.cls}`}>
                      {badge.label}
                    </span>
                    <div className="text-xs text-[var(--on-surface)] leading-snug">{q.title}</div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={queued}
                      onClick={() => {
                        sound.playSuccess()
                        addPracticeQuestion({ title: q.title, topic: q.topic, source: goal.title })
                        setQueuedIds((prev) => ({ ...prev, [q.id]: true }))
                        emitXpToast(5, 'Added to Practice Queue')
                      }}
                      className="sp-btn-secondary px-2.5 py-1.5 text-[10.5px] font-semibold cursor-pointer disabled:opacity-60"
                    >
                      {queued ? 'Queued ✓' : '+ Queue'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        sound.playPop()
                        navigate('/assistant')
                      }}
                      className="sp-btn-secondary px-2.5 py-1.5 text-[10.5px] font-semibold cursor-pointer"
                    >
                      Ask AI
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}

        {/* Adaptive Completion Footer */}
        <div className="pt-3 border-t border-[var(--border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <label className="flex items-center gap-2 text-xs text-[var(--on-surface-dim)]">
            <span>Actual minutes (trains your pace):</span>
            <input
              type="number"
              min={5}
              max={600}
              value={actualMinutes}
              onChange={(e) => setActualMinutes(e.target.value)}
              placeholder={`${activeDay.watchMinutes + activeDay.practiceMinutes}`}
              className="sp-input w-20 px-2.5 py-1.5 mono text-xs rounded-lg"
            />
          </label>
          <button
            type="button"
            disabled={saving}
            onClick={() => {
              sound.playPop()
              syncProgress({
                toggleCompleteDay: activeDay.day,
                ...(actualMinutes ? { actualMinutesSpent: Number(actualMinutes) } : {}),
              })
            }}
            className={`${isDayDone ? 'sp-btn-secondary' : 'sp-btn-primary'} px-5 py-2.5 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer`}
          >
            <span className="material-symbols-outlined text-[16px]">{isDayDone ? 'undo' : 'check_circle'}</span>
            <span>{isDayDone ? `Undo Day ${activeDay.day}` : `Complete Day ${activeDay.day} (+15 XP)`}</span>
          </button>
        </div>
      </div>
    </div>
  )
}
