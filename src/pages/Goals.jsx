import { lazy, Suspense, useState } from 'react'
import GoalCard from '../components/GoalCard'
import { useApp } from '../hooks/AppContext'
import { GOALS as MOCK_GOALS } from '../data/mockData'
import { sound } from '../utils/sound'

const CustomGoalBuilderModal = lazy(() => import('../components/CustomGoalBuilderModal'))
const ExamRescueModal = lazy(() => import('../components/ExamRescueModal'))

const FILTERS = ['All paths', 'University exams', 'My custom paths', 'Beginner friendly', 'Software roles', 'Data & AI']

export default function Goals() {
  const { goals } = useApp()
  const [builderMode, setBuilderMode] = useState(null) // null | 'CUSTOM' | 'UNIVERSITY_EXAM'
  const [showRescue, setShowRescue] = useState(false)
  const [filter, setFilter] = useState('All paths')

  const sourceGoals = Array.isArray(goals) && goals.length > 0 ? goals : MOCK_GOALS

  const visibleGoals = sourceGoals.filter(goal => {
    const diff = String(goal.difficulty || '').toLowerCase()
    const isCustom = Boolean(goal.createdByUserId || goal.kind === 'CUSTOM' || goal.kind === 'UNIVERSITY_EXAM')
    if (filter === 'University exams') return goal.kind === 'UNIVERSITY_EXAM'
    if (filter === 'My custom paths') return isCustom
    if (filter === 'Beginner friendly') return diff === 'beginner'
    if (filter === 'Software roles') return ['backend-developer', 'full-stack', 'android-developer', 'placement-prep'].includes(goal.id)
    if (filter === 'Data & AI') return ['ai-ml', 'data-engineer'].includes(goal.id)
    return true
  })

  return (
    <div className="sp-goals-page">
      {builderMode && (
        <Suspense fallback={null}>
          <CustomGoalBuilderModal initialMode={builderMode} onClose={() => setBuilderMode(null)} />
        </Suspense>
      )}
      {showRescue && (
        <Suspense fallback={null}>
          <ExamRescueModal onClose={() => setShowRescue(false)} />
        </Suspense>
      )}

      <section className="sp-goals-header sp-reveal">
        <div>
          <span className="sp-eyebrow">Choose your direction</span>
          <h1>One goal at a time.<br /><span>A plan you can trust.</span></h1>
          <p>Pick a curated tech career track, create a custom AI roadmap for any field (like Digital Marketing), or switch into University Exam Mode for AKTU, KU, DU &amp; custom colleges.</p>
          <div className="sp-goals-actions flex items-center gap-2.5 flex-wrap mt-4">
            <button
              type="button"
              onClick={() => {
                sound.playPop()
                setBuilderMode('CUSTOM')
              }}
              className="sp-btn-primary px-4 py-2.5 text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">auto_awesome</span>
              <span>Create Custom Goal</span>
            </button>
            <button
              type="button"
              onClick={() => {
                sound.playPop()
                setBuilderMode('UNIVERSITY_EXAM')
              }}
              className="sp-btn-secondary px-4 py-2.5 text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px] text-[var(--primary)]">school</span>
              <span>University Exam Mode</span>
            </button>
            <button
              type="button"
              onClick={() => {
                sound.playPop()
                setShowRescue(true)
              }}
              className="sp-btn-secondary px-4 py-2.5 text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer border-amber-400/40"
            >
              <span className="material-symbols-outlined text-[18px] text-amber-400">bolt</span>
              <span>80/20 Exam Rescue</span>
            </button>
          </div>
        </div>
        <div className="sp-goals-callout">
          <span className="material-symbols-outlined">playlist_play</span>
          <div>
            <strong>Playlist-Powered Daily Plan</strong>
            <p>Get 2–3 curated playlists with honest reasons, or paste your own YouTube link for a day-by-day watch, practice &amp; revision schedule.</p>
          </div>
        </div>
      </section>

      <div className="sp-goals-filters sp-reveal" role="tablist" aria-label="Career path filters">
        {FILTERS.map(item => (
          <button key={item} className={filter === item ? 'active' : ''} onClick={() => setFilter(item)}>
            {item}
          </button>
        ))}
      </div>

      <div className="sp-goals-grid">
        {visibleGoals.map((goal, index) => (
          <div className="sp-reveal" style={{ '--sp-delay': `${Math.min(index, 8) * 55}ms` }} key={goal.id}>
            <GoalCard goal={goal} />
          </div>
        ))}
      </div>

      {visibleGoals.length === 0 && (
        <div className="sp-empty-state">
          {filter === 'University exams' || filter === 'My custom paths'
            ? 'You have not created a custom or university exam plan yet. Click "Create Custom Goal" or "University Exam Mode" above to build one!'
            : 'No paths match this filter yet.'}
        </div>
      )}

      <section className="sp-custom-goal sp-reveal">
        <div>
          <span className="material-symbols-outlined">add_circle</span>
          <div>
            <h2>Need a custom skill or your university syllabus?</h2>
            <p>Create a roadmap for Digital Marketing, Finance, Design, or any AKTU / KU / DU / custom university subject with YouTube playlist scheduling and exam countdown math.</p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            className="sp-btn-primary px-4 py-2 text-xs font-semibold cursor-pointer"
            onClick={() => {
              sound.playPop()
              setBuilderMode('CUSTOM')
            }}
          >
            + Custom Skill
          </button>
          <button
            type="button"
            className="sp-btn-secondary px-4 py-2 text-xs font-semibold cursor-pointer"
            onClick={() => {
              sound.playPop()
              setBuilderMode('UNIVERSITY_EXAM')
            }}
          >
            + University Exam
          </button>
        </div>
      </section>
    </div>
  )
}
