import { useApp } from '../hooks/AppContext'
import AIChat from '../components/AIChat'
import { BACKEND_ROADMAP, OTHER_ROADMAPS, GOALS } from '../data/mockData'

export default function Assistant() {
  const { progress } = useApp()
  const goalId = progress?.goalId || 'backend-developer'
  const goalTitle = GOALS.find((g) => g.id === goalId)?.title || 'Backend Developer'
  const roadmap = goalId === 'backend-developer' ? BACKEND_ROADMAP : (OTHER_ROADMAPS[goalId] || [])
  const currentStage = roadmap.find((s) => s.id === progress?.currentStageId)
  const completedCount = (progress?.completedStages || []).length

  return (
    <div className="w-full flex flex-col gap-3 sm:gap-4 h-[calc(100dvh-13rem)] lg:h-[calc(100dvh-8.5rem)] min-h-[460px]">
      {/* Quiet Mentor Header */}
      <div className="sp-card p-4 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-[var(--primary-bg)] border border-[var(--border-bright)] flex items-center justify-center text-[var(--primary)] shrink-0">
            <span className="material-symbols-outlined text-[20px]">school</span>
          </div>
          <div className="flex flex-col min-w-0">
            <div className="text-xs text-[var(--primary)] font-semibold">
              SmartPrep Technical Mentor · {goalTitle}
            </div>
            <div className="text-sm font-bold text-[var(--on-surface)] truncate">
              {currentStage ? `Current stage: ${currentStage.title}` : 'DSA Solver, Code Debugger & Study Coach'}
            </div>
          </div>
        </div>

        <div className="hidden sm:flex items-center gap-2 shrink-0 text-xs text-[var(--on-surface-dim)] font-mono">
          <span>
            {completedCount}/{roadmap.length} stages
          </span>
        </div>
      </div>

      {/* Mentor Studio */}
      <div className="sp-card p-3.5 sm:p-4 flex-1 min-h-0 flex flex-col overflow-hidden">
        <AIChat />
      </div>
    </div>
  )
}
