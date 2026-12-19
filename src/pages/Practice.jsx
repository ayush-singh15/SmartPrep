import { useState } from 'react'
import PracticeBoard from '../components/PracticeBoard'
import WeakSpotBlitzModal from '../components/WeakSpotBlitzModal'
import CodeDiffModal from '../components/CodeDiffModal'
import SpacedRepetitionCard from '../components/SpacedRepetitionCard'
import CompanyPrepPacks from '../components/CompanyPrepPacks'
import AnimatedCounter from '../components/AnimatedCounter'
import { useApp } from '../hooks/AppContext'
import { GOALS } from '../data/mockData'
import { sound } from '../utils/sound'

export default function Practice() {
  const { practice, attempts, gamification, progress } = useApp()
  const [showBlitz, setShowBlitz] = useState(false)
  const [showDiff, setShowDiff] = useState(false)
  const goalId = progress?.goalId || 'backend-developer'
  const goalTitle = GOALS.find(g => g.id === goalId)?.title || 'Backend Developer'
  const solved = practice.filter(item => String(item.status || '').toUpperCase() === 'DONE').length
  const goodCount = attempts.filter(item => String(item.quality || '').toUpperCase() === 'GOOD').length
  const failed = attempts.length - goodCount
  const accuracy = attempts.length ? Math.round((goodCount / attempts.length) * 100) : 0
  return (
    <div className="sp-practice-page">
      {showBlitz && <WeakSpotBlitzModal onClose={() => setShowBlitz(false)} />}
      {showDiff && <CodeDiffModal onClose={() => setShowDiff(false)} />}
      <div className="sp-practice-overview">
        <div>
          <span className="sp-eyebrow">{goalTitle} practice</span>
          <h1>Build skill through repetition.</h1>
          <p>Questions and topic sheets adapt automatically to your active goal ({goalTitle}). On mobile, swipe right on any question to mark solved or swipe left to review.</p>
          <div className="flex items-center gap-2 flex-wrap mt-3">
            <button
              type="button"
              onClick={() => {
                sound.playPop()
                setShowBlitz(true)
              }}
              className="sp-btn-secondary px-3.5 py-2 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px] text-[var(--primary)]">style</span>
              <span>Launch 5-Min Weak-Spot Blitz (+40 XP)</span>
            </button>
            <button
              type="button"
              onClick={() => {
                sound.playPop()
                setShowDiff(true)
              }}
              className="sp-btn-secondary px-3.5 py-2 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px] text-[var(--primary)]">compare</span>
              <span>Smart Code Diff vs Optimal</span>
            </button>
          </div>
        </div>
        <div className="sp-practice-kpis">
          <div><strong><AnimatedCounter value={gamification?.xp || 0} /></strong><span>XP</span></div>
          <div><strong><AnimatedCounter value={solved} /></strong><span>solved</span></div>
          <div><strong><AnimatedCounter value={accuracy} suffix="%" /></strong><span>quality</span></div>
          <div><strong><AnimatedCounter value={failed} /></strong><span>needs review</span></div>
        </div>
      </div>
      <CompanyPrepPacks />
      <SpacedRepetitionCard />
      <PracticeBoard />
    </div>
  )
}
