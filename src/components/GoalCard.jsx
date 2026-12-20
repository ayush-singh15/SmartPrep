import { useNavigate } from 'react-router-dom'
import { useApp } from '../hooks/AppContext'
import { sound } from '../utils/sound'

export default function GoalCard({ goal }) {
  const { progress, selectGoal, removeCustomGoal } = useApp()
  const navigate = useNavigate()
  const isActive = progress?.goalId === goal.id
  const isCustom = Boolean(goal.createdByUserId || goal.kind === 'CUSTOM' || goal.kind === 'UNIVERSITY_EXAM')
  const stageCount = goal.stagesCount ?? (Array.isArray(goal.stages) ? goal.stages.length : goal.stages) ?? 0
  const difficultyLabel = goal.difficulty ? String(goal.difficulty).charAt(0).toUpperCase() + String(goal.difficulty).slice(1).toLowerCase() : 'Beginner'
  const examDays = goal.examDate
    ? Math.max(1, Math.ceil((new Date(goal.examDate).getTime() - Date.now()) / (24 * 60 * 60 * 1000)))
    : null

  async function handleSelect() {
    sound.playPop()
    if (!isActive) {
      sound.playSuccess()
      await selectGoal(goal.id)
      navigate('/dashboard')
    } else {
      navigate('/roadmap')
    }
  }

  return (
    <article
      className="sp-card flex flex-col justify-between gap-4 p-5 h-full"
      style={{
        borderColor: isActive ? 'var(--border-bright)' : 'var(--border)',
      }}
    >
      <div className="flex flex-col gap-3.5">
        {/* Header icon + title + inline active pill */}
        <div className="flex items-start gap-3">
          <div
            className="w-10 h-10 rounded-xl shrink-0 flex items-center justify-center border"
            style={{
              backgroundColor: isActive ? 'var(--primary-bg)' : 'var(--surface-mid)',
              borderColor: isActive ? 'var(--border-bright)' : 'var(--border)',
              color: isActive ? 'var(--primary)' : 'var(--on-surface-dim)',
            }}
          >
            <span className="material-symbols-outlined text-[20px]">{goal.icon}</span>
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-[15px] font-bold text-[var(--on-surface)] truncate m-0">
                {goal.title}
              </h3>
              <div className="flex items-center gap-1 shrink-0">
                {isCustom && (
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-400/35">
                    {goal.kind === 'UNIVERSITY_EXAM' ? 'Exam' : 'Custom'}
                  </span>
                )}
                {isActive && (
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[var(--primary-bg)] text-[var(--primary)] border border-[var(--border-bright)]">
                    Active
                  </span>
                )}
                {isCustom && (
                  <button
                    type="button"
                    title="Delete custom goal"
                    onClick={async (e) => {
                      e.stopPropagation()
                      sound.playPop()
                      await removeCustomGoal(goal.id).catch(() => {})
                    }}
                    className="w-6 h-6 rounded-md flex items-center justify-center text-[var(--on-surface-dim)] hover:text-[var(--error)] hover:bg-[var(--error-bg)] cursor-pointer border-0 bg-transparent"
                  >
                    <span className="material-symbols-outlined text-[15px]">delete</span>
                  </button>
                )}
              </div>
            </div>
            <div className="text-xs text-[var(--on-surface-dim)] mt-0.5 truncate">
              {goal.subtitle}
            </div>
          </div>
        </div>

        {/* Description */}
        <p className="text-[13px] text-[var(--on-surface-dim)] leading-relaxed m-0">
          {goal.description}
        </p>

        {/* Quiet metadata row */}
        <div className="flex items-center gap-2 flex-wrap text-[11px] text-[var(--on-surface-dim)] pt-0.5">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[var(--surface-mid)]/75 border border-[var(--border)]">
            <span className="material-symbols-outlined text-[13px]">schedule</span>
            {goal.duration}
          </span>
          <span className="px-2 py-0.5 rounded-md bg-[var(--surface-mid)]/75 border border-[var(--border)]">
            {stageCount} {goal.kind === 'UNIVERSITY_EXAM' ? 'units' : 'stages'}
          </span>
          <span className="px-2 py-0.5 rounded-md bg-[var(--surface-mid)]/75 border border-[var(--border)] font-medium text-[var(--on-surface)]">
            {difficultyLabel}
          </span>
          {examDays !== null && (
            <span className="px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-400/35 font-semibold text-amber-300 mono">
              {examDays}d to exam
            </span>
          )}
        </div>
      </div>

      {/* Clean solid CTA */}
      <button
        type="button"
        onClick={handleSelect}
        className={`${isActive ? 'sp-btn-primary' : 'sp-btn-secondary'} w-full py-2.5 text-[13px] font-semibold`}
      >
        {isActive ? 'Open active roadmap' : 'Select this goal'}
      </button>
    </article>
  )
}
