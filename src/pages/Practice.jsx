import PracticeBoard from '../components/PracticeBoard'
import { useApp } from '../hooks/AppContext'
import { GOALS } from '../data/mockData'

export default function Practice() {
  const { practice, attempts, gamification, progress } = useApp()
  const goalId = progress?.goalId || 'backend-developer'
  const goalTitle = GOALS.find(g => g.id === goalId)?.title || 'Backend Developer'
  const solved = practice.filter(item => String(item.status || '').toUpperCase() === 'DONE').length
  const goodCount = attempts.filter(item => String(item.quality || '').toUpperCase() === 'GOOD').length
  const failed = attempts.length - goodCount
  const accuracy = attempts.length ? Math.round((goodCount / attempts.length) * 100) : 0
  return (
    <div className="sp-practice-page">
      <div className="sp-practice-overview">
        <div>
          <span className="sp-eyebrow">{goalTitle} practice</span>
          <h1>Build skill through repetition.</h1>
          <p>Questions and topic sheets adapt automatically to your active goal ({goalTitle}).</p>
        </div>
        <div className="sp-practice-kpis">
          <div><strong>{gamification?.xp || 0}</strong><span>XP</span></div>
          <div><strong>{solved}</strong><span>solved</span></div>
          <div><strong>{accuracy}%</strong><span>quality</span></div>
          <div><strong>{failed}</strong><span>needs review</span></div>
        </div>
      </div>
      <PracticeBoard />
    </div>
  )
}
