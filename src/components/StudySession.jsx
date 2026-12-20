import { useState, useEffect, useMemo, useRef } from 'react'
import { createPortal } from 'react-dom'
import { useApp } from '../hooks/AppContext'
import { api } from '../services/api'
import { sound } from '../utils/sound'
import { triggerConfetti } from '../utils/confetti'
import { focusAudio } from '../utils/focusAudio'
import { emitXpToast } from '../utils/viewTransition'

const AMBIENT_SOUNDS = [
  { id: 'off', label: 'Silent', icon: 'volume_off' },
  { id: 'brown', label: 'Brown Noise', icon: 'graphic_eq' },
  { id: 'rain', label: 'Soft Rain', icon: 'water_drop' },
  { id: 'drone', label: 'Focus Drone', icon: 'waves' },
]

const PRESETS = [
  { label: '25 min', minutes: 25, runSeconds: 25 * 60 },
  { label: '45 min', minutes: 45, runSeconds: 45 * 60 },
  { label: '60 min', minutes: 60, runSeconds: 60 * 60 },
  { label: 'Demo 10s', minutes: 25, runSeconds: 10 },
]

const QUOTES = [
  { text: 'First, solve the problem. Then, write the code.', author: 'John Johnson' },
  { text: 'Simplicity is prerequisite for reliability.', author: 'Edsger Dijkstra' },
  { text: 'Clean code always looks like it was written by someone who cares.', author: 'Robert C. Martin' },
  { text: 'The only way to learn a new programming language is by writing programs in it.', author: 'Dennis Ritchie' },
]

export default function StudySession({ onClose }) {
  const { addStudySession, progress, goals, getRoadmap, toggleTopic, updateCustomGoalPlan } = useApp()
  const [preset, setPreset] = useState(PRESETS[0])
  const selectedMinutes = preset.minutes
  const totalSeconds = preset.runSeconds
  const [running, setRunning] = useState(false)
  const [secondsLeft, setSecondsLeft] = useState(25 * 60)
  const [completed, setCompleted] = useState(false)
  const [zenMode, setZenMode] = useState(false)
  const [ambient, setAmbient] = useState('off')
  const [markingTask, setMarkingTask] = useState(false)
  const [quoteIdx] = useState(() => Math.floor(Math.random() * QUOTES.length))
  const intervalRef = useRef(null)

  // Compute the exact next task from where the student left off
  const activeTask = useMemo(() => {
    const goalId = progress?.goalId
    const activeGoal = (goals || []).find((g) => g.id === goalId)
    const plan = activeGoal?.dailyPlan

    // 1. Playlist / Exam / 80-20 Rescue Daily Plan
    if (plan && Array.isArray(plan.days) && plan.days.length > 0) {
      const doneDays = new Set(plan.completedDays || [])
      const doneLecs = new Set(plan.completedLectureIds || [])
      for (const day of plan.days) {
        if (doneDays.has(day.day)) continue
        const nextLec = (day.lectures || []).find((l) => !doneLecs.has(l.videoId))
        if (nextLec) {
          const stageMatch = (activeGoal.stages || []).find((s) => s.title && day.unitOrStageTitle && s.title.includes(day.unitOrStageTitle.split(' ')[0]))
          const skipNote = stageMatch?.todayDescription?.startsWith('Skip for now:')
            ? stageMatch.todayDescription
            : null
          return {
            kind: 'playlist-lecture',
            goalId: activeGoal.id,
            dayNumber: day.day,
            videoId: nextLec.videoId,
            badge: `DAY ${day.day} · ${day.unitOrStageTitle || activeGoal.title}`,
            title: nextLec.title,
            url: nextLec.url || null,
            durationMinutes: nextLec.durationMinutes || 20,
            skipNote,
          }
        }
        return {
          kind: 'playlist-day',
          goalId: activeGoal.id,
          dayNumber: day.day,
          badge: `DAY ${day.day} · ${day.unitOrStageTitle || activeGoal.title}`,
          title: day.practiceQuestions?.[0]?.title || `Complete Day ${day.day} revision & practice`,
          url: plan.playlistUrl || null,
          durationMinutes: day.practiceMinutes || 25,
          skipNote: null,
        }
      }
    }

    // 2. Standard Career Track / Stage-Based Roadmap
    const roadmap = getRoadmap ? getRoadmap() : []
    const mastered = new Set(progress?.masteredTopics || [])
    const completedStages = new Set(progress?.completedStages || [])
    for (const stage of roadmap) {
      if (completedStages.has(stage.id)) continue
      const nextTopic = (stage.topics || []).find((t) => !mastered.has(t))
      if (nextTopic) {
        const resLink = Array.isArray(stage.resources) ? stage.resources.find((r) => r?.url)?.url || null : null
        const skipNote = stage.todayDescription?.startsWith('Skip for now:') ? stage.todayDescription : null
        return {
          kind: 'stage-topic',
          stageId: stage.id,
          badge: `STAGE ${stage.stageNumber || stage.stage || 1} · ${stage.title}`,
          title: nextTopic,
          url: resLink,
          durationMinutes: Math.max(15, Math.round((stage.estimatedMinutes || 60) / Math.max(1, (stage.topics || []).length))),
          skipNote,
        }
      }
    }
    return null
  }, [progress, goals, getRoadmap])

  async function handleMarkTaskDone() {
    if (!activeTask || markingTask) return
    setMarkingTask(true)
    sound.playSuccess()
    try {
      if (activeTask.kind === 'playlist-lecture') {
        const res = await api.updateCustomGoalDayProgress(activeTask.goalId, {
          toggleLectureId: activeTask.videoId,
        })
        if (res?.success && res.data?.dailyPlan) {
          updateCustomGoalPlan(activeTask.goalId, res.data.dailyPlan, res.data.overallPercent)
        }
        emitXpToast(10, 'Lecture Completed → Next Up!')
      } else if (activeTask.kind === 'playlist-day') {
        const res = await api.updateCustomGoalDayProgress(activeTask.goalId, {
          toggleCompleteDay: activeTask.dayNumber,
        })
        if (res?.success && res.data?.dailyPlan) {
          updateCustomGoalPlan(activeTask.goalId, res.data.dailyPlan, res.data.overallPercent)
        }
        emitXpToast(15, `Day ${activeTask.dayNumber} Done → Next Day!`)
      } else if (activeTask.kind === 'stage-topic') {
        await toggleTopic(activeTask.title)
        emitXpToast(10, 'Topic Mastered → Next Task!')
      }
    } catch {
      // Keep session timer running smoothly even if network glitches
    } finally {
      setMarkingTask(false)
    }
  }

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape' && onClose) onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      focusAudio.stop()
    }
  }, [onClose])

  useEffect(() => {
    if (!running) return
    intervalRef.current = setInterval(() => {
      setSecondsLeft(s => {
        if (s <= 1) {
          clearInterval(intervalRef.current)
          setRunning(false)
          setCompleted(true)
          sound.playFanfare()
          triggerConfetti()
          return 0
        }
        return s - 1
      })
    }, 1000)
    return () => clearInterval(intervalRef.current)
  }, [running])

  function startTimer() {
    sound.playPop()
    setSecondsLeft(totalSeconds)
    setRunning(true)
    setCompleted(false)
  }

  function pauseTimer() {
    sound.playPop()
    setRunning(false)
    clearInterval(intervalRef.current)
  }

  function resetTimer() {
    sound.playPop()
    setRunning(false)
    clearInterval(intervalRef.current)
    setSecondsLeft(totalSeconds)
    setCompleted(false)
  }

  function handleComplete() {
    sound.playSuccess()
    focusAudio.stop()
    addStudySession(selectedMinutes)
    emitXpToast(Math.max(15, Math.round(selectedMinutes * 0.6)), `${selectedMinutes}m Focus Session Logged!`)
    onClose && onClose()
  }

  function toggleAmbient(nextId) {
    sound.playPop()
    setAmbient(nextId)
    focusAudio.start(nextId)
  }

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0')
  const ss = String(secondsLeft % 60).padStart(2, '0')
  const timerProgress = 1 - secondsLeft / totalSeconds
  const circumference = 2 * Math.PI * 54
  const dashOffset = circumference * (1 - timerProgress)

  return createPortal(
    <div style={{
      position: 'fixed', inset: 0, zIndex: 999,
      backgroundColor: 'rgba(5, 10, 18, 0.8)',
      backdropFilter: 'blur(8px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: 16,
    }}>
      <div className="sp-fadein" style={{
        background: 'linear-gradient(145deg, var(--surface-low) 0%, rgba(16, 24, 38, 0.98) 100%)',
        border: '1px solid var(--border-bright)',
        borderRadius: zenMode ? 24 : 16, padding: zenMode ? 36 : 26,
        width: '100%', maxWidth: zenMode ? 520 : 395, maxHeight: '92vh', overflowY: 'auto',
        display: 'flex', flexDirection: 'column', gap: 16,
        boxShadow: '0 20px 50px -10px rgba(0, 0, 0, 0.7), 0 0 30px -5px var(--primary-glow)',
      }}>
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div style={{
              width: 32, height: 32, borderRadius: 8,
              background: 'var(--primary-gradient)',
              display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff'
            }}>
              <span className="material-symbols-outlined" style={{ fontSize: 18 }}>timer</span>
            </div>
            <div>
              <div className="mono" style={{ color: 'var(--primary)', fontSize: '0.6875rem', fontWeight: 700 }}>SMARTPREP ZEN FOCUS</div>
              <div style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--on-surface)' }}>Deep Work Timer</div>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <button
              type="button"
              title="Toggle Zen Expanded Mode"
              onClick={() => setZenMode((z) => !z)}
              style={{
                width: 30, height: 30, borderRadius: 6,
                background: zenMode ? 'var(--primary-bg)' : 'var(--surface-mid)',
                border: `1px solid ${zenMode ? 'var(--primary)' : 'var(--border)'}`,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                cursor: 'pointer', color: zenMode ? 'var(--primary)' : 'var(--on-surface-dim)'
              }}
            >
              <span className="material-symbols-outlined" style={{ fontSize: 17 }}>
                {zenMode ? 'close_fullscreen' : 'open_in_full'}
              </span>
            </button>
            <button onClick={() => { focusAudio.stop(); onClose && onClose() }} style={{
              width: 30, height: 30, borderRadius: 6,
              background: 'var(--surface-mid)', border: '1px solid var(--border)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              cursor: 'pointer', color: 'var(--on-surface-dim)'
            }}>
              <span className="material-symbols-outlined" style={{ fontSize: 18 }}>close</span>
            </button>
          </div>
        </div>

        {/* Guided Current Task (Where You Left Off) */}
        {activeTask ? (
          <div style={{
            padding: '12px 13px',
            borderRadius: 12,
            background: 'var(--primary-bg)',
            border: '1px solid var(--border-bright)',
            display: 'flex',
            flexDirection: 'column',
            gap: 7,
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
              <span className="mono" style={{ fontSize: '0.625rem', fontWeight: 700, color: 'var(--primary)', letterSpacing: '0.04em' }}>
                {activeTask.badge}
              </span>
              <span className="mono" style={{ fontSize: '0.625rem', color: 'var(--on-surface-dim)', flexShrink: 0 }}>
                ~{activeTask.durationMinutes}m
              </span>
            </div>
            <div style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--on-surface)', lineHeight: 1.35 }}>
              {activeTask.title}
            </div>
            {activeTask.skipNote && (
              <div style={{ fontSize: '0.68rem', color: '#fda4af', lineHeight: 1.35 }}>
                {activeTask.skipNote}
              </div>
            )}
            <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap', marginTop: 2 }}>
              {activeTask.url && (
                <a
                  href={activeTask.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="sp-btn-secondary"
                  style={{
                    padding: '6px 10px',
                    fontSize: '0.72rem',
                    fontWeight: 600,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    textDecoration: 'none',
                  }}
                >
                  <span className="material-symbols-outlined" style={{ fontSize: 14, color: 'var(--primary)' }}>play_circle</span>
                  <span>Watch Lecture</span>
                </a>
              )}
              <button
                type="button"
                disabled={markingTask}
                onClick={handleMarkTaskDone}
                className="sp-btn-primary"
                style={{
                  flex: 1,
                  padding: '6px 10px',
                  fontSize: '0.72rem',
                  fontWeight: 600,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 4,
                  cursor: 'pointer',
                }}
              >
                <span className="material-symbols-outlined" style={{ fontSize: 14 }}>check_circle</span>
                <span>{markingTask ? 'Saving...' : 'Mark Done → Next Task'}</span>
              </button>
            </div>
          </div>
        ) : (
          <div style={{
            padding: '8px 12px', borderRadius: 8,
            background: 'rgba(255, 255, 255, 0.03)',
            border: '1px solid var(--border)',
            textAlign: 'center'
          }}>
            <div style={{ fontSize: '0.8125rem', color: 'var(--on-surface-dim)', fontStyle: 'italic', lineHeight: 1.4 }}>
              "{QUOTES[quoteIdx].text}"
            </div>
            <div className="mono" style={{ fontSize: '0.6875rem', color: 'var(--primary)', marginTop: 4 }}>
              — {QUOTES[quoteIdx].author}
            </div>
          </div>
        )}

        {/* Circular timer */}
        <div style={{ display: 'flex', justifyContent: 'center', position: 'relative', margin: '4px 0' }}>
          <svg width={130} height={130} style={{ transform: 'rotate(-90deg)' }}>
            <circle cx={65} cy={65} r={54} fill="none" stroke="var(--surface-mid)" strokeWidth={6} />
            <circle
              cx={65} cy={65} r={54} fill="none"
              stroke={completed ? '#10b981' : 'var(--primary)'}
              strokeWidth={7}
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              style={{ transition: 'stroke-dashoffset 0.5s linear' }}
            />
          </svg>
          <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
            {completed ? (
              <span className="material-symbols-outlined" style={{ color: '#10b981', fontSize: 42 }}>check_circle</span>
            ) : (
              <>
                <span className="mono" style={{ fontSize: '1.75rem', fontWeight: 800, color: 'var(--on-surface)', lineHeight: 1 }}>{mm}:{ss}</span>
                <span className="mono" style={{ fontSize: '0.625rem', color: 'var(--primary)', marginTop: 4, letterSpacing: '0.04em' }}>
                  {running ? 'FOCUSED RUN' : 'STANDBY'}
                </span>
              </>
            )}
          </div>
        </div>

        {/* Presets */}
        {!running && !completed && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6 }}>
            {PRESETS.map(p => (
              <button
                key={p.label}
                onClick={() => {
                  sound.playPop()
                  setPreset(p)
                  setSecondsLeft(p.runSeconds)
                }}
                style={{
                  padding: '7px 0', borderRadius: 6, cursor: 'pointer',
                  border: `1px solid ${preset.label === p.label ? 'var(--primary)' : 'var(--border)'}`,
                  background: preset.label === p.label ? 'var(--primary-bg)' : 'var(--surface-mid)',
                  color: preset.label === p.label ? 'var(--primary)' : 'var(--on-surface-dim)',
                  fontSize: '0.75rem', fontWeight: 600,
                  boxShadow: preset.label === p.label ? '0 0 10px var(--primary-glow)' : 'none',
                }}
              >
                {p.label}
              </button>
            ))}
          </div>
        )}

        {/* Zero-Download WebAudio Ambient Focus Soundscapes */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div className="mono" style={{ fontSize: '0.65rem', color: 'var(--on-surface-dim)', letterSpacing: '0.06em' }}>
            AMBIENT FOCUS SOUNDSCAPE (0 KB SYNTH)
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6 }}>
            {AMBIENT_SOUNDS.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => toggleAmbient(a.id)}
                style={{
                  padding: '6px 4px', borderRadius: 8, cursor: 'pointer',
                  border: `1px solid ${ambient === a.id ? 'var(--primary)' : 'var(--border)'}`,
                  background: ambient === a.id ? 'var(--primary-bg)' : 'var(--surface-mid)',
                  color: ambient === a.id ? 'var(--primary)' : 'var(--on-surface-dim)',
                  fontSize: '0.68rem', fontWeight: 600,
                  display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2,
                }}
              >
                <span className="material-symbols-outlined" style={{ fontSize: 15 }}>{a.icon}</span>
                <span>{a.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Controls */}
        {completed ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ textAlign: 'center', color: '#10b981', fontWeight: 700, fontSize: '0.9375rem' }}>
              Focus session completed! 🎉 +{selectedMinutes}m logged
            </div>
            <button className="sp-btn-primary" onClick={handleComplete}
              style={{ padding: '11px 0', width: '100%', fontSize: '0.9375rem' }}>
              Save Progress to Dashboard
            </button>
            <button className="sp-btn-secondary" onClick={resetTimer}
              style={{ padding: '8px 0', width: '100%', fontSize: '0.8125rem' }}>
              Start Another Sprint
            </button>
          </div>
        ) : (
          <div style={{ display: 'flex', gap: 8 }}>
            {!running ? (
              <button className="sp-btn-primary" onClick={startTimer}
                style={{ flex: 1, padding: '11px 0', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                <span className="material-symbols-outlined" style={{ fontSize: 20 }}>play_arrow</span>
                Start Focus Timer
              </button>
            ) : (
              <button className="sp-btn-secondary" onClick={pauseTimer}
                style={{ flex: 1, padding: '11px 0', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                <span className="material-symbols-outlined" style={{ fontSize: 20 }}>pause</span>
                Pause
              </button>
            )}
            <button className="sp-btn-secondary" onClick={resetTimer}
              style={{ width: 46, height: 46, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0 }}>
              <span className="material-symbols-outlined" style={{ fontSize: 20 }}>restart_alt</span>
            </button>
          </div>
        )}
      </div>
    </div>,
    document.body
  )
}