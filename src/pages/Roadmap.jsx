import { lazy, Suspense, useState } from 'react'
import { useApp } from '../hooks/AppContext'
import RoadmapStage from '../components/RoadmapStage'
import ProgressBar from '../components/ProgressBar'
import StudySession from '../components/StudySession'
import { GOALS } from '../data/mockData'
import { sound } from '../utils/sound'

const DailyPlaylistPlanner = lazy(() => import('../components/DailyPlaylistPlanner'))
const CustomGoalBuilderModal = lazy(() => import('../components/CustomGoalBuilderModal'))

export default function Roadmap() {
  const { progress, goals, getRoadmap } = useApp()
  const [showSession, setShowSession] = useState(false)
  const [builderMode, setBuilderMode] = useState(null)
  const roadmap = getRoadmap()

  const goalId = progress?.goalId || 'backend-developer'
  const goalData = (goals || []).find(g => g.id === goalId) || GOALS.find(g => g.id === goalId)
  const hasDailyPlan = Boolean(goalData?.dailyPlan?.days?.length > 0)
  const [activeTab, setActiveTab] = useState(hasDailyPlan ? 'daily' : 'stages')

  const effectiveTab = hasDailyPlan ? activeTab : 'stages'
  const goalLabel = goalData?.title || goalId.split('-').map(w => w[0].toUpperCase() + w.slice(1)).join(' ')
  const completedCount = (progress?.completedStages || []).length

  return (
    <div className="w-full flex flex-col gap-4 sp-roadmap-page">
      {showSession && <StudySession onClose={() => setShowSession(false)} />}
      {builderMode && (
        <Suspense fallback={null}>
          <CustomGoalBuilderModal initialMode={builderMode} onClose={() => setBuilderMode(null)} />
        </Suspense>
      )}

      {/* Header */}
      <div className="sp-roadmap-hero sp-reveal" style={{
        backgroundColor: 'var(--surface-low)', border: '1px solid var(--border)',
        borderRadius: 10, padding: 14,
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, flexWrap: 'wrap', marginBottom: 10 }}>
          <div>
            <div className="mono" style={{ fontSize: '0.6875rem', color: 'var(--primary)', fontWeight: 600, marginBottom: 2 }}>
              {goalData?.kind === 'UNIVERSITY_EXAM' ? 'UNIVERSITY EXAM ROADMAP' : goalData?.kind === 'CUSTOM' ? 'CUSTOM AI ROADMAP' : 'YOUR LEARNING PATH'}
            </div>
            <div style={{ fontSize: '1.125rem', fontWeight: 700, color: 'var(--on-surface)' }}>{goalLabel}</div>
            <div style={{ fontSize: '0.8rem', color: 'var(--on-surface-dim)', marginTop: 2 }}>
              {goalData?.subtitle} · {roadmap.length} {goalData?.kind === 'UNIVERSITY_EXAM' ? 'exam units' : 'learning stages'}
            </div>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => {
                sound.playPop()
                setBuilderMode('CUSTOM')
              }}
              className="sp-btn-secondary cursor-pointer"
              style={{ padding: '7px 11px', fontSize: '0.78rem', display: 'flex', alignItems: 'center', gap: 4 }}
            >
              <span className="material-symbols-outlined" style={{ fontSize: 15 }}>add_circle</span>
              <span>Custom / Exam Plan</span>
            </button>
            <button
              onClick={() => setShowSession(true)}
              className="sp-btn-primary"
              style={{ padding: '7px 12px', fontSize: '0.8125rem', display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}
            >
              <span className="material-symbols-outlined" style={{ fontSize: 16 }}>play_arrow</span>
              Start a study session
            </button>
          </div>
        </div>
        <ProgressBar value={progress?.overallPercent || 0} max={100} />
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 5, fontSize: '0.75rem' }}>
          <span style={{ color: 'var(--on-surface-dim)' }}>
            {effectiveTab === 'daily' && goalData?.dailyPlan
              ? `${(goalData.dailyPlan.completedDays || []).length} of ${goalData.dailyPlan.days.length} days complete`
              : `${completedCount} of ${roadmap.length} stages complete`}
          </span>
          <span className="mono" style={{ color: 'var(--primary)' }}>{progress?.overallPercent || 0}%</span>
        </div>
      </div>

      {/* View Tabs for Playlist-Backed Custom / Exam Goals */}
      {hasDailyPlan && (
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              sound.playPop()
              setActiveTab('daily')
            }}
            className={`px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
              effectiveTab === 'daily'
                ? 'border-[var(--border-bright)] bg-[var(--primary-bg)] text-[var(--primary)]'
                : 'border-[var(--border)] bg-[var(--surface-low)] text-[var(--on-surface-dim)]'
            }`}
          >
            <span className="material-symbols-outlined text-[16px]">calendar_today</span>
            <span>Daily Playlist Plan</span>
          </button>
          <button
            type="button"
            onClick={() => {
              sound.playPop()
              setActiveTab('stages')
            }}
            className={`px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
              effectiveTab === 'stages'
                ? 'border-[var(--border-bright)] bg-[var(--primary-bg)] text-[var(--primary)]'
                : 'border-[var(--border)] bg-[var(--surface-low)] text-[var(--on-surface-dim)]'
            }`}
          >
            <span className="material-symbols-outlined text-[16px]">route</span>
            <span>{goalData?.kind === 'UNIVERSITY_EXAM' ? 'Units 1–5 Overview' : 'Stages Overview'}</span>
          </button>
        </div>
      )}

      {/* Body */}
      {effectiveTab === 'daily' && hasDailyPlan ? (
        <Suspense fallback={<div className="sp-card p-6 text-xs text-[var(--on-surface-dim)]">Loading daily playlist plan...</div>}>
          <DailyPlaylistPlanner goal={goalData} />
        </Suspense>
      ) : (
        <div className="sp-roadmap-stages" style={{ display: 'flex', flexDirection: 'column' }}>
          {roadmap.map((stage, i) => (
            <div className="sp-reveal" style={{ '--sp-delay': `${Math.min(i, 8) * 55}ms` }} key={stage.id}>
              <RoadmapStage stage={stage} index={i} isLast={i === roadmap.length - 1} />
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
