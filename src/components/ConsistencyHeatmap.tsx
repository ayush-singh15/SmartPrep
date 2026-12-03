import { useMemo } from 'react'

interface SessionLike {
  completedAt?: string
  durationMinutes?: number
}

interface ActivityLike {
  createdAt?: string
}

interface AttemptLike {
  createdAt?: string
}

interface ConsistencyHeatmapProps {
  sessions?: SessionLike[]
  activity?: ActivityLike[]
  attempts?: AttemptLike[]
  streak?: number
}

function toDayKey(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export default function ConsistencyHeatmap({
  sessions = [],
  activity = [],
  attempts = [],
  streak = 0,
}: ConsistencyHeatmapProps) {
  const { weeks, activeDays, totalMinutes } = useMemo(() => {
    const counts = new Map<string, { score: number; minutes: number }>()

    const add = (iso: string | undefined, weight: number, mins = 0) => {
      if (!iso) return
      const d = new Date(iso)
      if (Number.isNaN(d.getTime())) return
      const key = toDayKey(d)
      const prev = counts.get(key) || { score: 0, minutes: 0 }
      counts.set(key, { score: prev.score + weight, minutes: prev.minutes + mins })
    }

    sessions.forEach(s => add(s.completedAt, 2, s.durationMinutes || 0))
    attempts.forEach(a => add(a.createdAt, 1, 0))
    activity.forEach(a => add(a.createdAt, 1, 0))

    // Build 12 weeks (84 days) ending today
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const days: Array<{ key: string; label: string; level: number; score: number; minutes: number }> = []
    let activeCount = 0
    let minutesSum = 0

    for (let i = 83; i >= 0; i--) {
      const d = new Date(today)
      d.setDate(today.getDate() - i)
      const key = toDayKey(d)
      const entry = counts.get(key) || { score: 0, minutes: 0 }
      if (entry.score > 0) activeCount++
      minutesSum += entry.minutes
      const level =
        entry.score === 0 ? 0 :
        entry.score === 1 ? 1 :
        entry.score <= 3 ? 2 :
        entry.score <= 5 ? 3 : 4
      days.push({
        key,
        label: d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
        level,
        score: entry.score,
        minutes: entry.minutes,
      })
    }

    const grouped: typeof days[] = []
    for (let w = 0; w < 12; w++) {
      grouped.push(days.slice(w * 7, w * 7 + 7))
    }

    return { weeks: grouped, activeDays: activeCount, totalMinutes: minutesSum }
  }, [sessions, activity, attempts])

  return (
    <div className="sp-card p-5 sp-reveal sp-stagger-2">
      <div className="flex items-center justify-between gap-3 flex-wrap mb-3.5">
        <div>
          <div className="mono text-[10px] text-[var(--primary)] font-bold tracking-wider uppercase">
            12-WEEK STUDY CONSISTENCY
          </div>
          <h3 className="font-display text-sm sm:text-base font-bold text-[var(--on-surface)] mt-0.5">
            Your preparation momentum
          </h3>
        </div>
        <div className="flex items-center gap-2 text-xs mono">
          <span className="px-2.5 py-1 rounded-md bg-[var(--warning-bg)] text-[var(--warning)] font-semibold border border-[var(--warning)]/25">
            {streak}d streak
          </span>
          <span className="px-2.5 py-1 rounded-md bg-[var(--surface-mid)] text-[var(--on-surface-dim)] border border-[var(--border)]">
            {activeDays} active days
          </span>
          {totalMinutes > 0 && (
            <span className="hidden sm:inline-flex px-2.5 py-1 rounded-md bg-[var(--primary-bg)] text-[var(--primary)] font-semibold border border-[var(--primary)]/20">
              {totalMinutes}m logged
            </span>
          )}
        </div>
      </div>

      <div className="overflow-x-auto pb-1">
        <div className="inline-flex gap-1.5" role="img" aria-label={`12-week activity heatmap with ${activeDays} active days`}>
          {weeks.map((week, wi) => (
            <div key={wi} className="flex flex-col gap-1.5">
              {week.map(day => (
                <div
                  key={day.key}
                  className={`sp-hm-cell sp-hm-${day.level}`}
                  title={`${day.label}: ${day.score} activity${day.score === 1 ? '' : ' events'}${day.minutes ? ` (${day.minutes} min)` : ''}`}
                />
              ))}
            </div>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between mt-3 pt-2.5 border-t border-[var(--border)] text-[11px] text-[var(--on-surface-dim)]">
        <span>Tracked from your SmartPrep study sessions & practice attempts</span>
        <div className="flex items-center gap-1.5 shrink-0">
          <span>Less</span>
          <span className="sp-hm-cell sp-hm-0" />
          <span className="sp-hm-cell sp-hm-1" />
          <span className="sp-hm-cell sp-hm-2" />
          <span className="sp-hm-cell sp-hm-3" />
          <span className="sp-hm-cell sp-hm-4" />
          <span>More</span>
        </div>
      </div>
    </div>
  )
}
