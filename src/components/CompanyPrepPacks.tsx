import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useApp } from '../hooks/AppContext'
import { sound } from '../utils/sound'
import { emitXpToast } from '../utils/viewTransition'

const PACKS = [
  {
    id: 'startup',
    title: 'Product Startup',
    subtitle: 'Ship fast, practical DSA + APIs',
    icon: 'rocket_launch',
    round: 'dsa',
    questions: [
      { title: 'Build Paginated REST API', topic: 'Backend APIs' },
      { title: 'Two Sum', topic: 'Arrays & Hashing' },
      { title: 'Debounce Search Input Hook', topic: 'Frontend' },
    ],
  },
  {
    id: 'faang',
    title: 'FAANG-style DSA',
    subtitle: 'Optimal Big-O & hard edge cases',
    icon: 'hub',
    round: 'dsa',
    questions: [
      { title: 'LRU Cache', topic: 'Design / DSA' },
      { title: 'Minimum Window Substring', topic: 'Sliding Window' },
      { title: '3Sum', topic: 'Two Pointers' },
    ],
  },
  {
    id: 'backend',
    title: 'Backend & System Design',
    subtitle: 'Caching, queues, SQL & auth',
    icon: 'dns',
    round: 'system-design',
    questions: [
      { title: 'Design Rate Limiter Middleware', topic: 'System Design' },
      { title: 'Optimize N+1 Query with Joins', topic: 'SQL & Databases' },
      { title: 'JWT Authentication & Refresh Flow', topic: 'Security' },
    ],
  },
  {
    id: 'campus',
    title: 'Campus Service-based',
    subtitle: 'Core CS, SQL & clean fundamentals',
    icon: 'school',
    round: 'cs-core',
    questions: [
      { title: 'Valid Parentheses', topic: 'Stack' },
      { title: 'Second Highest Salary (SQL)', topic: 'SQL' },
      { title: 'Binary Search', topic: 'Binary Search' },
    ],
  },
]

export default function CompanyPrepPacks() {
  const { addPracticeQuestion } = useApp()
  const navigate = useNavigate()
  const [addedId, setAddedId] = useState<string | null>(null)

  function loadPack(pack: (typeof PACKS)[number]) {
    sound.playSuccess()
    pack.questions.forEach((q) => {
      addPracticeQuestion({ title: q.title, topic: q.topic, source: pack.title })
    })
    setAddedId(pack.id)
    emitXpToast(10, `Loaded ${pack.title} Pack!`)
    window.setTimeout(() => setAddedId(null), 2000)
  }

  return (
    <div className="sp-card p-4 sm:p-5 flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div>
          <h3 className="text-sm font-bold text-[var(--on-surface)] m-0">Target Company Prep Packs</h3>
          <p className="text-[11px] text-[var(--on-surface-dim)] m-0 mt-0.5">
            Load curated question sets tailored to your target interview style.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
        {PACKS.map((pack) => (
          <div
            key={pack.id}
            className="p-3 rounded-xl border border-[var(--border)] bg-[var(--surface-mid)]/70 flex flex-col justify-between gap-2.5"
          >
            <div>
              <div className="flex items-center gap-2 text-[var(--primary)]">
                <span className="material-symbols-outlined text-[18px]">{pack.icon}</span>
                <span className="text-xs font-bold text-[var(--on-surface)]">{pack.title}</span>
              </div>
              <p className="text-[11px] text-[var(--on-surface-dim)] m-0 mt-1">{pack.subtitle}</p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => loadPack(pack)}
                className="sp-btn-primary flex-1 py-1.5 text-[10.5px] font-semibold cursor-pointer"
              >
                {addedId === pack.id ? 'Added!' : '+ Load 3'}
              </button>
              <button
                type="button"
                onClick={() => {
                  sound.playPop()
                  navigate('/interview')
                }}
                className="sp-btn-secondary px-2 py-1.5 text-[10.5px] font-semibold cursor-pointer"
                title="Practice in Mock Interview Room"
              >
                Mock
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
