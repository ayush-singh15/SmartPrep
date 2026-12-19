import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { api } from '../services/api'
import { focusAudio } from '../utils/focusAudio'
import { sound } from '../utils/sound'
import { emitXpToast } from '../utils/viewTransition'

const ROOMS = [
  { id: 'dsa', name: 'DSA Sprint Room', mins: 25, icon: 'code', vibe: 'Deep problem solving' },
  { id: 'system-design', name: 'System Design Lounge', mins: 45, icon: 'hub', vibe: 'Architecture & scaling' },
  { id: 'placement', name: 'Placement Prep Silent', mins: 30, icon: 'school', vibe: 'Zero distractions' },
]

export default function StudyRoomModal({ onClose }: { onClose: () => void }) {
  const [roomId, setRoomId] = useState('dsa')
  const [running, setRunning] = useState(false)
  const [secondsLeft, setSecondsLeft] = useState(25 * 60)
  const [ambient, setAmbient] = useState<'off' | 'brown' | 'rain' | 'drone'>('off')
  const [peers, setPeers] = useState<number>(3)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      focusAudio.stop()
    }
  }, [onClose])

  useEffect(() => {
    api
      .getPublicPulse()
      .then((res) => {
        if (res?.success && res.data?.studyingNow) {
          setPeers(Math.max(1, res.data.studyingNow))
        }
      })
      .catch(() => {})
  }, [])

  useEffect(() => {
    if (!running) return
    const timer = window.setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) {
          setRunning(false)
          sound.playFanfare()
          emitXpToast(30, 'Co-Study Room Session Complete!')
          return 0
        }
        return s - 1
      })
    }, 1000)
    return () => window.clearInterval(timer)
  }, [running])

  function selectRoom(room: (typeof ROOMS)[number]) {
    sound.playPop()
    setRoomId(room.id)
    setRunning(false)
    setSecondsLeft(room.mins * 60)
  }

  function switchAmbient(next: 'off' | 'brown' | 'rain' | 'drone') {
    sound.playPop()
    setAmbient(next)
    focusAudio.start(next)
  }

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0')
  const ss = String(secondsLeft % 60).padStart(2, '0')

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Live Co-Study Room"
      className="fixed inset-0 z-[999] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="sp-card sp-spatial-sheet w-full max-w-lg p-5 sm:p-6 flex flex-col gap-4 border border-[var(--border-bright)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="mono text-[10.5px] font-bold uppercase tracking-wider text-emerald-400 inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>{peers} Studying Live Right Now</span>
            </div>
            <h2 className="font-display text-lg font-bold text-[var(--on-surface)] m-0 mt-0.5">
              Silent Co-Study Room
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-[var(--surface-mid)] border border-[var(--border)] flex items-center justify-center text-[var(--on-surface-dim)] cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {ROOMS.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => selectRoom(r)}
              className={`p-2.5 rounded-xl border text-left cursor-pointer transition-colors ${
                roomId === r.id
                  ? 'border-[var(--border-bright)] bg-[var(--primary-bg)] text-[var(--primary)]'
                  : 'border-[var(--border)] bg-[var(--surface-mid)] text-[var(--on-surface-dim)]'
              }`}
            >
              <span className="material-symbols-outlined text-[18px]">{r.icon}</span>
              <div className="text-[11px] font-bold text-[var(--on-surface)] mt-1 leading-tight">{r.name}</div>
              <div className="mono text-[9.5px] mt-0.5">{r.mins}m sprint</div>
            </button>
          ))}
        </div>

        <div className="rounded-2xl border border-[var(--border-bright)]/60 bg-[var(--surface-mid)]/80 py-6 text-center">
          <div className="mono text-5xl font-extrabold text-[var(--on-surface)] tracking-wider">
            {mm}:{ss}
          </div>
          <p className="text-xs text-[var(--on-surface-dim)] m-0 mt-2">
            Synced silent timer · zero video bandwidth · ambient WebAudio
          </p>
        </div>

        <div className="flex items-center justify-center gap-1.5 flex-wrap">
          {(['off', 'brown', 'rain', 'drone'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => switchAmbient(mode)}
              className={`px-3 py-1.5 rounded-full border mono text-[10.5px] font-semibold cursor-pointer ${
                ambient === mode
                  ? 'border-[var(--border-bright)] bg-[var(--primary-bg)] text-[var(--primary)]'
                  : 'border-[var(--border)] bg-[var(--surface-mid)] text-[var(--on-surface-dim)]'
              }`}
            >
              {mode === 'off' ? 'Silent' : mode === 'brown' ? 'Brown Noise' : mode === 'rain' ? 'Soft Rain' : 'Theta Drone'}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              sound.playPop()
              setRunning((v) => !v)
            }}
            className="sp-btn-primary flex-1 py-2.5 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">{running ? 'pause' : 'play_arrow'}</span>
            <span>{running ? 'Pause Co-Study' : 'Join Focus Sprint'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              sound.playPop()
              const r = ROOMS.find((x) => x.id === roomId) || ROOMS[0]
              setRunning(false)
              setSecondsLeft(r.mins * 60)
            }}
            className="sp-btn-secondary px-4 py-2.5 text-xs font-semibold cursor-pointer"
          >
            Reset
          </button>
        </div>
      </div>
    </div>,
    document.body
  )
}
