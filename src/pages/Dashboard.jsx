import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useApp } from '../hooks/AppContext'
import ProgressBar from '../components/ProgressBar'
import StudySession from '../components/StudySession'
import DiagnosticQuiz from '../components/DiagnosticQuiz'
import BrandLogo from '../components/BrandLogo'
import ConsistencyHeatmap from '../components/ConsistencyHeatmap'
import LiveStudyPulse from '../components/LiveStudyPulse'
import WeakSpotBlitzModal from '../components/WeakSpotBlitzModal'
import ReadinessCardModal from '../components/ReadinessCardModal'
import StudyRoomModal from '../components/StudyRoomModal'
import WeeklyDigestModal from '../components/WeeklyDigestModal'
import SpacedRepetitionCard from '../components/SpacedRepetitionCard'
import AnimatedCounter from '../components/AnimatedCounter'
import { BACKEND_ROADMAP, OTHER_ROADMAPS, WEAK_AREAS, GOALS } from '../data/mockData'
import { HERO_THEMES } from '../data/heroThemes'
import { DEV_MEMES, HERO_DEV_MEMES } from '../data/devMemes'
import { sound } from '../utils/sound'

function getGreeting() {
  const h = new Date().getHours()
  if (h < 12) return 'Good morning'
  if (h < 17) return 'Good afternoon'
  return 'Good evening'
}

export default function Dashboard() {
  const { profile, user, auth, progress, getRoadmap, activity, practice, attempts, sessions, gamification, weakAreas: persistedWeakAreas, heroTheme, isSmartphoneMode } = useApp()
  const firstName = (user?.name || auth?.name || profile?.name || 'Student').split(' ')[0]
  const navigate = useNavigate()
  const [showSession, setShowSession] = useState(false)
  const [showQuiz, setShowQuiz] = useState(false)
  const [showBlitz, setShowBlitz] = useState(false)
  const [showCard, setShowCard] = useState(false)
  const [showStudyRoom, setShowStudyRoom] = useState(false)
  const [showDigest, setShowDigest] = useState(false)
  const [quoteIndex, setQuoteIndex] = useState(0)
  const [quoteMode, setQuoteMode] = useState('meme')
  const activeHero = HERO_THEMES.find(h => h.id === heroTheme) || HERO_THEMES[0]
  const heroMemes = HERO_DEV_MEMES[activeHero.id] || []
  const memePick = DEV_MEMES[quoteIndex % DEV_MEMES.length]
  const activeQuote =
    quoteMode === 'meme'
      ? (quoteIndex % 2 === 0 && heroMemes.length > 0
          ? heroMemes[Math.floor(quoteIndex / 2) % heroMemes.length]
          : `${memePick.line} ${memePick.punchline}`)
      : activeHero.quotes[quoteIndex % activeHero.quotes.length]

  const goalId = progress?.goalId || 'backend-developer'
  const roadmap = getRoadmap()
  const currentStageData = roadmap.find(s => s.id === progress?.currentStageId)
  const nextLockedStage = roadmap.find(s => !((progress?.completedStages || []).includes(s.id)) && s.id !== progress?.currentStageId)
  const touched = [...(progress?.completedStages || []), progress?.currentStageId].filter(Boolean)

  // Compute weak topics from persisted practice attempts first, then persisted weakAreas, with stage-guided fallback
  const attemptWeakCounts = (attempts || []).reduce((acc, a) => {
    const q = String(a?.quality || '').toUpperCase()
    if ((q === 'NEEDS_DETAIL' || q === 'POOR') && a?.topic) {
      acc[a.topic] = (acc[a.topic] || 0) + 1
    }
    return acc
  }, {})
  const computedFromAttempts = Object.entries(attemptWeakCounts)
    .sort((a, b) => b[1] - a[1])
    .map(([topic, count]) => ({
      id: `attempt-${topic}`,
      topic,
      severity: count >= 2 ? 'error' : 'warning',
      action: `${count} attempt${count > 1 ? 's' : ''} needed more depth — practice again`,
      timeEstimate: '15 min review',
    }))
  const weakAreas =
    computedFromAttempts.length > 0
      ? computedFromAttempts
      : (persistedWeakAreas && persistedWeakAreas.length > 0
          ? persistedWeakAreas.filter(w => !w.resolved)
          : WEAK_AREAS.filter(w => touched.includes(w.stageId)))
  const trackLabel = (GOALS.find(g => g.id === goalId) || {}).subtitle || 'Engineering Stack'

  const weeklyPct = Math.round(((progress?.weeklyHours || 0) / (progress?.weeklyTarget || 8)) * 100)
  const goalLabel = goalId.split('-').map(w => w[0].toUpperCase() + w.slice(1)).join(' ')
  const completedCount = (progress?.completedStages || []).length
  const lastCompleted = roadmap.filter(s => (progress?.completedStages || []).includes(s.id)).pop()
  const openPractice = practice.filter(item => String(item.status || '').toUpperCase() !== 'DONE').slice(0, 3)

  return (
    <div className="flex flex-col gap-5 w-full">
      {/* Modals placed cleanly outside the document flow */}
      {showSession && <StudySession onClose={() => setShowSession(false)} />}
      {showQuiz && <DiagnosticQuiz onClose={() => setShowQuiz(false)} />}
      {showBlitz && <WeakSpotBlitzModal onClose={() => setShowBlitz(false)} />}
      {showCard && <ReadinessCardModal onClose={() => setShowCard(false)} />}
      {showStudyRoom && <StudyRoomModal onClose={() => setShowStudyRoom(false)} />}
      {showDigest && <WeeklyDigestModal onClose={() => setShowDigest(false)} />}

      {/* Live Community Studying Pulse */}
      <LiveStudyPulse variant="compact" />

      {/* ── 1. GREETING & PIPELINE HERO CARD ── */}
      <div className="sp-card p-5 sm:p-6 overflow-hidden sp-reveal sp-stagger-1">
        <div className="flex items-start justify-between gap-4">
          <div className="flex flex-col min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs text-[var(--primary)] font-semibold">
                This week
              </span>
            </div>
            <h1 className="font-display text-2xl sm:text-[26px] font-bold text-[var(--on-surface)] tracking-tight leading-tight">
              {getGreeting()}, {firstName}
            </h1>
            <p className="text-sm text-[var(--on-surface-dim)] mt-1.5">
              {profile?.degree || 'Student'} {profile?.branch || 'CSE'} · {profile?.semester || profile?.year || 'Active Learner'}
            </p>
          </div>

          <BrandLogo size={44} showWordmark={false} />
        </div>

        {/* Pipeline Bar */}
        <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-3.5 sm:p-4 mt-4 shadow-sm">
          <div className="flex items-center justify-between gap-2 mb-2 flex-wrap">
            <div className="flex items-center gap-2 min-w-0">
              <span className="material-symbols-outlined text-[var(--primary)] text-[18px] shrink-0">verified</span>
              <span className="mono text-xs sm:text-sm font-semibold text-[var(--primary)] truncate">
                {goalLabel}
              </span>
            </div>
            <span className="mono text-xs text-[var(--secondary)] shrink-0">
              Stage {completedCount + (currentStageData ? 1 : 0)} / {roadmap.length}
            </span>
          </div>

          <ProgressBar value={progress?.overallPercent || 0} max={100} height={7} />

          <div className="flex items-center justify-between text-xs text-[var(--on-surface-dim)] mt-2.5 flex-wrap gap-1">
            <span className="font-mono"><AnimatedCounter value={progress?.overallPercent || 0} suffix="% complete" /></span>
            <span className="text-[var(--on-surface-dim)] font-medium flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--primary)]" />
              On track
            </span>
          </div>
        </div>

        {/* High-Impact Power Actions Strip (Blitz, Mock Interview, Share Badge) */}
        <div className="flex items-center gap-2 flex-wrap mt-3.5">
          <button
            type="button"
            onClick={() => {
              sound.playPop()
              setShowBlitz(true)
            }}
            className="sp-btn-secondary px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[16px] text-[var(--primary)]">style</span>
            <span>5-Min Weak-Spot Blitz</span>
          </button>
          <button
            type="button"
            onClick={() => {
              sound.playPop()
              navigate('/interview')
            }}
            className="sp-btn-secondary px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[16px] text-[var(--primary)]">record_voice_over</span>
            <span>Mock Interview</span>
          </button>
          <button
            type="button"
            onClick={() => {
              sound.playPop()
              setShowCard(true)
            }}
            className="sp-btn-secondary px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[16px] text-[var(--primary)]">badge</span>
            <span>Share Readiness Card</span>
          </button>
          <button
            type="button"
            onClick={() => {
              sound.playPop()
              setShowStudyRoom(true)
            }}
            className="sp-btn-secondary px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[16px] text-emerald-400">groups</span>
            <span>Co-Study Room</span>
          </button>
          <button
            type="button"
            onClick={() => {
              sound.playPop()
              setShowDigest(true)
            }}
            className="sp-btn-secondary px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[16px] text-sky-400">ac_unit</span>
            <span>Weekly Digest & Freeze</span>
          </button>
        </div>

        {/* Smartphone Edition Thumb Quick-Actions */}
        {isSmartphoneMode && (
          <div className="sp-mobile-2col grid grid-cols-2 gap-2.5 mt-3.5">
            <button
              type="button"
              onClick={() => {
                sound.playPop()
                setShowSession(true)
              }}
              className="sp-btn-primary min-h-[44px] px-3 py-2.5 text-xs font-semibold inline-flex items-center justify-center gap-1.5"
            >
              <span className="material-symbols-outlined text-[18px]">play_arrow</span>
              <span>Start Focus</span>
            </button>
            <button
              type="button"
              onClick={() => {
                sound.playPop()
                navigate('/assistant')
              }}
              className="sp-btn-secondary min-h-[44px] px-3 py-2.5 text-xs font-semibold inline-flex items-center justify-center gap-1.5"
            >
              <span className="material-symbols-outlined text-[18px] text-[var(--primary)]">forum</span>
              <span>Ask AI Mentor</span>
            </button>
          </div>
        )}

        {/* Hero Coding / Meme Dialogue Strip */}
        <div className="mt-3.5 flex items-center justify-between gap-3 rounded-xl border border-[var(--border-bright)] bg-[var(--primary-bg)] px-3.5 py-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className="w-7 h-7 rounded-lg shrink-0 flex items-center justify-center text-white shadow-sm"
              style={{ background: `linear-gradient(135deg, ${activeHero.primary}, ${activeHero.accent})` }}
            >
              <span className="material-symbols-outlined text-[16px]">{quoteMode === 'meme' ? 'terminal' : activeHero.icon}</span>
            </span>
            <div className="min-w-0">
              <div className="mono text-[10px] font-bold uppercase tracking-wider text-[var(--primary)] flex items-center gap-2 flex-wrap">
                <span>{activeHero.name} · {quoteMode === 'meme' ? 'DEV_MEME.ts' : activeHero.realm}</span>
                <span className="px-1.5 py-0.2 rounded bg-black/20 text-[var(--on-surface-dim)] font-semibold normal-case">
                  ~$ git branch: main · bugs: 0 (known)
                </span>
              </div>
              <p className="text-xs sm:text-[13px] text-[var(--on-surface)] font-medium leading-snug mono sm:font-sans mt-0.5">
                {quoteMode === 'meme' ? `// ${activeQuote}` : `“${activeQuote}”`}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                sound.playPop()
                setQuoteMode(m => (m === 'meme' ? 'hero' : 'meme'))
              }}
              title="Toggle Dev Meme / Hero Quote"
              className="px-2 h-7 rounded-lg border border-[var(--border)] bg-[var(--surface-low)] hover:border-[var(--border-bright)] mono text-[10px] font-bold text-[var(--primary)] cursor-pointer transition-colors"
            >
              {quoteMode === 'meme' ? 'Meme' : 'Hero'}
            </button>
            <button
              type="button"
              onClick={() => {
                sound.playPop()
                setQuoteIndex(i => i + 1)
              }}
              title="Next line"
              className="w-7 h-7 rounded-lg border border-[var(--border)] bg-[var(--surface-low)] hover:border-[var(--border-bright)] flex items-center justify-center text-[var(--on-surface-dim)] hover:text-[var(--primary)] cursor-pointer transition-colors"
            >
              <span className="material-symbols-outlined text-[16px]">refresh</span>
            </button>
          </div>
        </div>
      </div>

      {/* ── 1B. 12-WEEK STUDY CONSISTENCY HEATMAP ── */}
      <ConsistencyHeatmap
        sessions={sessions}
        activity={activity}
        attempts={attempts}
        streak={progress?.streak || gamification?.streak || 0}
      />

      {/* ── 1C. SPACED REPETITION DUE TODAY QUEUE ── */}
      <SpacedRepetitionCard />

      {/* ── 2. CURRENT STAGE / DIRECTIVE CARD ── */}
      {currentStageData ? (
        <div className="sp-card p-5 sm:p-6 border-[var(--primary)]/50 shadow-md">
          {/* Header row */}
          <div className="flex items-center justify-between gap-3 mb-3 flex-wrap">
            <div className="flex items-center gap-2">
              <span className="mono text-xs font-bold bg-[var(--primary-bg)] text-[var(--primary)] px-2.5 py-1 rounded border border-[var(--primary)]/30">
                STAGE {String(currentStageData.stage).padStart(2, '0')}
              </span>
              <span className="mono text-xs text-[var(--on-surface-dim)]">
                {currentStageData.subtitle}
              </span>
            </div>
            <span className="badge-active mono text-[11px] font-bold px-2.5 py-0.5 rounded-full flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--primary)] animate-pulse" />
              IN PROGRESS
            </span>
          </div>

          {/* Directive details */}
          <div className="mb-4">
            <div className="mono text-[11px] text-[var(--secondary)] font-bold tracking-wider uppercase mb-1">
              Your next best step
            </div>
            <h2 className="text-base sm:text-lg font-bold text-[var(--on-surface)] leading-snug">
              {currentStageData.todayFocus || currentStageData.topics?.[0] || currentStageData.title}
            </h2>
            {currentStageData.todayDescription && (
              <p className="text-xs sm:text-sm text-[var(--on-surface-dim)] mt-1.5 leading-relaxed">
                {currentStageData.todayDescription}
              </p>
            )}
          </div>

          {/* Meta specs */}
          <div className="flex items-center gap-4 py-2 border-y border-[var(--border)] font-mono text-xs text-[var(--on-surface-dim)] flex-wrap">
            <div className="flex items-center gap-1.5 text-[var(--primary)] font-semibold">
              <span className="material-symbols-outlined text-[16px]">schedule</span>
              <span>Est. {currentStageData.estimatedMinutes || 45} min</span>
            </div>
            <div className="flex items-center gap-1.5 text-[var(--tertiary)]">
              <span className="material-symbols-outlined text-[16px]">task_alt</span>
              <span>{currentStageData.topics?.length || 3} Checkpoints</span>
            </div>
            <div className="flex items-center gap-1.5 text-[var(--secondary-hi)]">
              <span className="material-symbols-outlined text-[16px]">code</span>
              <span>{trackLabel}</span>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex items-center gap-3 pt-4">
            <button
              onClick={() => {
                sound.playPop()
                setShowSession(true)
              }}
              className="sp-btn-primary flex-1 h-11 flex items-center justify-center gap-2 text-sm sm:text-base font-semibold"
            >
              <span className="material-symbols-outlined text-[20px]">play_arrow</span>
              <span>Continue Session</span>
            </button>
            <button
              onClick={() => {
                sound.playPop()
                setShowSession(true)
              }}
              className="sp-btn-secondary h-11 px-4 flex items-center gap-1.5 font-mono text-xs sm:text-sm text-[var(--primary)] font-bold"
              title="Quick Pomodoro Sprint"
            >
              <span className="material-symbols-outlined text-[18px]">timer</span>
              <span>25m</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="sp-card p-5 bg-[var(--tertiary-bg)] border-[var(--tertiary)] text-center">
          <div className="text-base font-bold text-[var(--tertiary)]">
            All Roadmap Stages Verified! 🎉
          </div>
          <p className="text-xs text-[var(--on-surface-dim)] mt-1">
            You've completed all stages. Review weak areas or pick another career goal.
          </p>
        </div>
      )}

      {/* ── 3. TELEMETRY BENTO GRID (RESPONSIVE: 1 col on small, 2 cols on medium+) ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Study this week Card */}
        <div className="sp-card p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between text-[var(--on-surface-dim)]">
            <span className="text-xs font-semibold uppercase tracking-wider">Study this week</span>
            <span className="material-symbols-outlined text-[18px] text-[var(--primary)]">query_stats</span>
          </div>

          <div className="my-3">
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-bold text-[var(--on-surface)] leading-none">
                {progress?.weeklyHours || 0}
              </span>
              <span className="mono text-xs text-[var(--on-surface-dim)]">
                / {progress?.weeklyTarget || 8}.0h logged
              </span>
            </div>
            <div className="mt-2.5">
              <ProgressBar value={progress?.weeklyHours || 0} max={progress?.weeklyTarget || 8} color="tertiary" height={6} />
            </div>
          </div>

          <div className="text-xs font-medium text-[var(--tertiary)] flex items-center gap-1.5">
            <span className="material-symbols-outlined text-[15px]">trending_up</span>
            <span>{weeklyPct}% {weeklyPct >= 80 ? '(On Track)' : '(Active Sprint)'}</span>
          </div>
        </div>

        {/* Your consistency Card */}
        <div className="sp-card p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between text-[var(--on-surface-dim)]">
            <span className="text-xs font-semibold uppercase tracking-wider">Your consistency</span>
            <span className="material-symbols-outlined text-[18px] text-[var(--error)]">local_fire_department</span>
          </div>

          <div className="my-3">
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-bold text-[var(--on-surface)] leading-none">
                {progress?.streak || 0}
              </span>
              <span className="mono text-xs text-[var(--on-surface-dim)]">days in a row</span>
            </div>
            <div className="mono text-xs text-[var(--on-surface-dim)] mt-2">
              Stage {String(completedCount + 1).padStart(2, '0')} Telemetry Eval in 4d
            </div>
          </div>

          <div className="text-xs font-medium text-[var(--secondary-hi)] flex items-center gap-1.5">
            <span className="material-symbols-outlined text-[15px]">event_repeat</span>
            <span>Saturday, 18:00 IST</span>
          </div>
        </div>
      </div>

      {/* ── 4. PRACTICE MOMENTUM CARD ── */}
      <div className="sp-card sp-momentum-card p-5">
        <div className="flex items-center justify-between gap-3 mb-3">
          <div><span className="sp-eyebrow">Practice momentum</span><h3 className="text-base font-bold mt-1">Keep the streak alive.</h3></div>
          <span className="material-symbols-outlined text-[var(--warning)] text-[25px]">local_fire_department</span>
        </div>
        <div className="sp-momentum-stats"><div><strong>{gamification?.xp || 0}</strong><span>XP earned</span></div><div><strong>{gamification?.streak || 0}</strong><span>day streak</span></div><div><strong>{practice.filter(item => item.status === 'done').length}</strong><span>solved</span></div></div>
        {openPractice.length ? <div className="sp-next-problems">{openPractice.map(item => <div key={item.id}><span className="material-symbols-outlined">radio_button_unchecked</span><span>{item.title}</span><span>{item.topic}</span></div>)}</div> : <p className="text-xs text-[var(--on-surface-dim)]">Your queue is clear. Add another problem from Practice.</p>}
        <button className="sp-btn-secondary w-full py-2.5 mt-3 text-xs font-semibold" onClick={() => navigate('/practice')}><span className="material-symbols-outlined text-[17px] mr-1">arrow_forward</span> Open practice queue</button>
      </div>
      {/* ── 4. DIAGNOSTIC WEAK AREAS CARD ── */}
      <div className="sp-card p-5">
        <div className="flex items-center justify-between gap-3 mb-2 flex-wrap">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-[var(--error)] text-[20px]">bug_report</span>
            <h3 className="text-sm sm:text-base font-bold text-[var(--on-surface)]">
              Topics to revisit
            </h3>
          </div>
          <span className="badge-alert mono text-[10px] font-bold px-2 py-0.5 rounded">
            {weakAreas.length} FLAGGED
          </span>
        </div>

        <p className="text-xs text-[var(--on-surface-dim)] mb-3 leading-relaxed">
          Use these quick checks to strengthen areas that need another pass.
        </p>

        <div className="flex flex-col gap-2.5">
          {weakAreas.map(w => (
            <div
              key={w.id}
              className="p-3 bg-[var(--surface-mid)] border border-[var(--border)] rounded-lg flex items-start gap-3 transition-colors hover:border-[var(--primary)]/40"
            >
              <span className="material-symbols-outlined text-[17px] text-[var(--secondary-hi)] shrink-0 mt-0.5">
                priority_high
              </span>
              <div className="flex flex-col min-w-0 flex-1">
                <div className="text-xs sm:text-sm font-semibold text-[var(--on-surface)] truncate">
                  {w.topic}
                </div>
                <div className="flex items-center gap-2 text-[11px] font-mono text-[var(--on-surface-dim)] mt-0.5 flex-wrap">
                  <span className={w.severity === 'error' ? 'text-[var(--error)] font-bold' : 'text-[var(--primary)] font-bold'}>
                    {w.action}
                  </span>
                  <span>•</span>
                  <span>{w.time}</span>
                </div>
              </div>
            </div>
          ))}
        </div>

        <button
          onClick={() => {
            sound.playPop()
            setShowQuiz(true)
          }}
          className="sp-btn-secondary w-full py-2.5 px-4 mt-3.5 text-xs font-mono font-bold flex items-center justify-center gap-2 text-[var(--primary)]"
        >
          <span className="material-symbols-outlined text-[17px]">quiz</span>
          <span>Take a 5-minute skills check</span>
        </button>
      </div>

      {/* ── 5. PIPELINE MILESTONES ── */}
      <div className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between text-xs px-1 text-[var(--on-surface-dim)] font-mono font-semibold tracking-wider uppercase">
          <span>Your roadmap</span>
          <span className="text-[var(--primary)]">Track: {trackLabel}</span>
        </div>

        {/* Completed Milestone */}
        {lastCompleted && (
          <div className="p-3.5 bg-[var(--surface-low)] border border-[var(--border)] rounded-xl flex items-center justify-between gap-3 shadow-sm">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-[var(--tertiary-bg)] border border-[var(--tertiary)]/30 text-[var(--tertiary)] flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[18px]">check_circle</span>
              </div>
              <div className="flex flex-col min-w-0">
                <span className="text-xs sm:text-sm font-bold text-[var(--on-surface)] truncate">
                  {String(lastCompleted.stage).padStart(2, '0')} {lastCompleted.title}
                </span>
                <span className="mono text-[11px] text-[var(--tertiary)] font-semibold">
                  Verified{lastCompleted.score ? ` • Score: ${lastCompleted.score}%` : ''}
                </span>
              </div>
            </div>
            <span className="mono text-xs text-[var(--on-surface-dim)] shrink-0">
              {lastCompleted.completedAt || 'Done'}
            </span>
          </div>
        )}

        {/* Next Locked Stage */}
        {nextLockedStage && (
          <div className="p-3.5 bg-[var(--surface-low)]/60 border border-[var(--border)] rounded-xl flex items-center justify-between gap-3 opacity-70">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-[var(--surface-mid)] border border-[var(--border)] text-[var(--on-surface-dim)] flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[18px]">lock</span>
              </div>
              <div className="flex flex-col min-w-0">
                <span className="text-xs sm:text-sm font-semibold text-[var(--secondary-hi)] truncate">
                  {String(nextLockedStage.stage).padStart(2, '0')} {nextLockedStage.title}
                </span>
                <span className="mono text-[11px] text-[var(--on-surface-dim)]">
                  Prerequisite: Stage {String(nextLockedStage.stage - 1).padStart(2, '0')} Verified
                </span>
              </div>
            </div>
            <span className="mono text-xs text-[var(--on-surface-dim)] shrink-0">Queued</span>
          </div>
        )}
      </div>

      {/* ── 6. KERNEL ACTIVITY LOG ── */}
      <div className="sp-card p-4 sm:p-5">
        <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-[var(--border)]">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-[var(--primary)] text-[16px]">history</span>
            <span className="mono text-xs font-bold text-[var(--on-surface)] uppercase tracking-wider">
              Recent activity
            </span>
          </div>
          <span className="mono text-[10px] text-[var(--on-surface-dim)]">Saved automatically</span>
        </div>

        <div className="flex flex-col gap-2 font-mono text-xs">
          {activity.slice(0, 5).map((a, i) => (
            <div
              key={a.id || i}
              className="flex items-center justify-between py-1.5 text-[var(--on-surface-dim)] gap-3 border-b border-[var(--border)]/40 last:border-none"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="text-[var(--primary)] font-bold shrink-0">&gt;</span>
                <span className="text-[var(--on-surface)] truncate font-sans text-xs">
                  {a.text}
                </span>
              </div>
              <span className="text-[11px] text-[var(--secondary)] shrink-0">{a.time}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

