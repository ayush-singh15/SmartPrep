import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useApp } from '../hooks/AppContext'
import { isAdminUser } from '../utils/admin'
import { api } from '../services/api'
import AnimatedCounter from '../components/AnimatedCounter'
import { sound } from '../utils/sound'

export default function AdminDashboard() {
  const navigate = useNavigate()
  const { user } = useApp()
  const allowed = isAdminUser(user)
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [autoRefresh, setAutoRefresh] = useState(true)
  const [error, setError] = useState(null)

  const fetchTelemetry = useCallback(async () => {
    if (!allowed) {
      setLoading(false)
      return
    }
    try {
      const res = await api.getSystemOverview()
      if (res?.success && res.data) {
        setData(res.data)
        setError(null)
      }
    } catch (err) {
      setError(err?.message || 'Unable to load system telemetry')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchTelemetry()
  }, [fetchTelemetry])

  useEffect(() => {
    if (!autoRefresh) return
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetchTelemetry()
      }
    }, 15_000)
    return () => window.clearInterval(timer)
  }, [autoRefresh, fetchTelemetry])

  const load = data?.load || {}
  const metrics = data?.metrics || {}
  const infra = data?.infrastructure || {}
  const status = load.statusBreakdown || { ok2xx: 0, client4xx: 0, rateLimited429: 0, server5xx: 0 }
  const totalStatus = Math.max(1, status.ok2xx + status.client4xx + status.rateLimited429 + status.server5xx)
  const okRatePct = Math.round((status.ok2xx / totalStatus) * 100)

  if (!allowed) {
    return (
      <div className="w-full py-12 flex items-center justify-center">
        <div className="sp-card p-6 sm:p-8 max-w-md w-full text-center flex flex-col items-center gap-3 border border-[var(--border-bright)]">
          <div className="w-14 h-14 rounded-2xl bg-[var(--error)]/15 border border-[var(--error)]/40 flex items-center justify-center text-[var(--error)]">
            <span className="material-symbols-outlined text-[30px]">lock</span>
          </div>
          <div className="mono text-[11px] font-bold uppercase tracking-wider text-[var(--error)]">
            403 · Owner Access Only
          </div>
          <h1 className="font-display text-xl font-bold text-[var(--on-surface)] m-0">
            Admin Dashboard Restricted
          </h1>
          <p className="text-xs text-[var(--on-surface-dim)] m-0 leading-relaxed">
            System load, throughput, and activity telemetry are restricted exclusively to the SmartPrep owner account.
          </p>
          <button
            type="button"
            onClick={() => navigate('/dashboard')}
            className="sp-btn-primary px-5 py-2 text-xs font-semibold mt-2 cursor-pointer"
          >
            Return to My Week
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="w-full flex flex-col gap-5">
      {/* Header Cockpit */}
      <div className="sp-card p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 mono text-[11px] font-bold uppercase tracking-wider text-[var(--primary)]">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>System & Load Telemetry Cockpit</span>
          </div>
          <h1 className="font-display text-2xl font-bold text-[var(--on-surface)] m-0 mt-1">
            Admin Activity & Scalability Monitor
          </h1>
          <p className="text-xs sm:text-sm text-[var(--on-surface-dim)] m-0 mt-1">
            Live request throughput, p50/p95 API latency, Edge/RAM cache efficiency, AI Mentor quality, and campus study load.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <button
            type="button"
            onClick={() => {
              sound.playPop()
              setAutoRefresh((v) => !v)
            }}
            className={`px-3 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
              autoRefresh
                ? 'border-[var(--border-bright)] bg-[var(--primary-bg)] text-[var(--primary)]'
                : 'border-[var(--border)] bg-[var(--surface-mid)] text-[var(--on-surface-dim)]'
            }`}
          >
            <span className="material-symbols-outlined text-[15px]">sync</span>
            <span>Auto 15s: {autoRefresh ? 'ON' : 'OFF'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              sound.playPop()
              fetchTelemetry()
            }}
            className="sp-btn-primary px-3.5 py-2 text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <span className="material-symbols-outlined text-[15px]">refresh</span>
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="sp-card p-4 border border-[var(--error)]/50 text-xs text-[var(--error)]">
          {error}
        </div>
      )}

      {/* Primary Load & Latency Gauges */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="sp-card p-4">
          <div className="flex items-center justify-between text-xs text-[var(--on-surface-dim)]">
            <span>Live Throughput</span>
            <span className="material-symbols-outlined text-[17px] text-[var(--primary)]">speed</span>
          </div>
          <div className="mono text-2xl font-extrabold text-[var(--on-surface)] mt-1.5">
            <AnimatedCounter value={load.rpm || 0} suffix=" req/m" />
          </div>
          <div className="mono text-[11px] text-[var(--on-surface-dim)] mt-1">
            {load.requestsLast15m || 0} in 15m · {load.totalRequestsServed || 0} total warm
          </div>
        </div>

        <div className="sp-card p-4">
          <div className="flex items-center justify-between text-xs text-[var(--on-surface-dim)]">
            <span>API Latency (p50 / p95)</span>
            <span className="material-symbols-outlined text-[17px] text-[var(--primary)]">timer</span>
          </div>
          <div className="mono text-2xl font-extrabold text-[var(--on-surface)] mt-1.5">
            <AnimatedCounter value={load.p50LatencyMs || 0} suffix="ms" />
            <span className="text-sm text-[var(--on-surface-dim)] font-normal"> / {load.p95LatencyMs || 0}ms</span>
          </div>
          <div className="mono text-[11px] text-emerald-400 mt-1">
            {okRatePct}% 2xx healthy · {status.server5xx || 0} 5xx
          </div>
        </div>

        <div className="sp-card p-4">
          <div className="flex items-center justify-between text-xs text-[var(--on-surface-dim)]">
            <span>Stampede Cache Hit Rate</span>
            <span className="material-symbols-outlined text-[17px] text-[var(--primary)]">bolt</span>
          </div>
          <div className="mono text-2xl font-extrabold text-[var(--primary)] mt-1.5">
            <AnimatedCounter value={load.cache?.hitRatePct ?? 100} suffix="%" />
          </div>
          <div className="mono text-[11px] text-[var(--on-surface-dim)] mt-1">
            {(load.cache?.hits || 0) + (load.cache?.coalescedHits || 0)} hits · {load.cache?.entries || 0} keys cached
          </div>
        </div>

        <div className="sp-card p-4">
          <div className="flex items-center justify-between text-xs text-[var(--on-surface-dim)]">
            <span>Container Memory & Region</span>
            <span className="material-symbols-outlined text-[17px] text-[var(--primary)]">memory</span>
          </div>
          <div className="mono text-2xl font-extrabold text-[var(--on-surface)] mt-1.5">
            <AnimatedCounter value={load.runtime?.heapUsedMb || 0} decimals={1} suffix=" MB" />
          </div>
          <div className="mono text-[11px] text-[var(--on-surface-dim)] mt-1">
            RSS {load.runtime?.memoryRssMb || 0} MB · {load.runtime?.region || 'edge'} · up {load.runtime?.uptimeSec || 0}s
          </div>
        </div>
      </div>

      {/* Infrastructure Health Strip */}
      <div className="sp-card p-4 grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="flex items-center gap-3 p-3 rounded-xl bg-[var(--surface-mid)]/60 border border-[var(--border)]">
          <span className="material-symbols-outlined text-emerald-400">database</span>
          <div className="min-w-0">
            <div className="text-xs font-bold text-[var(--on-surface)]">Database Pool</div>
            <div className="mono text-[11px] text-[var(--on-surface-dim)] truncate">
              {infra.database || 'Neon PostgreSQL Pooled'}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-3 p-3 rounded-xl bg-[var(--surface-mid)]/60 border border-[var(--border)]">
          <span className="material-symbols-outlined text-[var(--primary)]">shield</span>
          <div className="min-w-0">
            <div className="text-xs font-bold text-[var(--on-surface)]">1,000-User Rate Guard</div>
            <div className="mono text-[11px] text-[var(--on-surface-dim)]">
              {infra.distributedRateLimit ? 'Upstash Redis + Per-User Hash' : 'In-Memory Per-User Hash'} · 429s: {status.rateLimited429 || 0}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-3 p-3 rounded-xl bg-[var(--surface-mid)]/60 border border-[var(--border)]">
          <span className="material-symbols-outlined text-[var(--primary)]">psychology</span>
          <div className="min-w-0">
            <div className="text-xs font-bold text-[var(--on-surface)]">AI Mentor Engine</div>
            <div className="mono text-[11px] text-[var(--on-surface-dim)] truncate">
              {infra.aiMentor?.configured
                ? `Active: ${(infra.aiMentor.availableProviders || [infra.aiMentor.provider]).join(' → ')}`
                : 'Local Structured Mentor'}
            </div>
          </div>
        </div>
      </div>

      {/* Campus Engagement & AI Telemetry */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="sp-card p-4">
          <div className="text-xs text-[var(--on-surface-dim)]">Enrolled Learners</div>
          <div className="mono text-xl font-extrabold text-[var(--on-surface)] mt-1">
            <AnimatedCounter value={metrics.users?.total || 0} />
          </div>
          <div className="mono text-[11px] text-emerald-400 mt-0.5">
            {Math.max(load.activeHeartbeats15m || 0, 1)} live now · {metrics.users?.active24h || 0} active 24h
          </div>
        </div>
        <div className="sp-card p-4">
          <div className="text-xs text-[var(--on-surface-dim)]">Focus Sessions</div>
          <div className="mono text-xl font-extrabold text-[var(--on-surface)] mt-1">
            <AnimatedCounter value={metrics.study?.totalSessions || 0} />
          </div>
          <div className="mono text-[11px] text-[var(--on-surface-dim)] mt-0.5">
            {metrics.study?.hoursThisWeek || 0}h across {metrics.study?.sessionsThisWeek || 0} sessions this wk
          </div>
        </div>
        <div className="sp-card p-4">
          <div className="text-xs text-[var(--on-surface-dim)]">Practice & Code Runner</div>
          <div className="mono text-xl font-extrabold text-[var(--on-surface)] mt-1">
            <AnimatedCounter value={metrics.practice?.solvedItems || 0} /> / {metrics.practice?.totalItems || 0}
          </div>
          <div className="mono text-[11px] text-[var(--on-surface-dim)] mt-0.5">
            {metrics.practice?.completionPct || 0}% solved · {metrics.practice?.codeExecutions || 0} code runs
          </div>
        </div>
        <div className="sp-card p-4">
          <div className="text-xs text-[var(--on-surface-dim)]">AI Mentor Quality</div>
          <div className="mono text-xl font-extrabold text-[var(--primary)] mt-1">
            <AnimatedCounter value={metrics.aiMentor?.helpfulPct ?? 100} suffix="% helpful" />
          </div>
          <div className="mono text-[11px] text-[var(--on-surface-dim)] mt-0.5">
            {metrics.aiMentor?.totalInteractions || 0} queries · {metrics.aiMentor?.ratedInteractions || 0} rated
          </div>
        </div>
      </div>

      {/* Two-Column Detail: Hot Routes + Live Request Feed AND Track Distribution + Campus Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="sp-card p-4 sm:p-5 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-[var(--on-surface)] m-0">
              Hot API Endpoints & Latency
            </h2>
            <span className="mono text-[10.5px] text-[var(--on-surface-dim)]">Rolling 15m window</span>
          </div>

          {loading && !data ? (
            <div className="text-xs text-[var(--on-surface-dim)] py-6">Sampling live routes...</div>
          ) : (
            <div className="space-y-2">
              {(load.topRoutes || []).map((r) => (
                <div
                  key={r.route}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[var(--surface-mid)]/65 border border-[var(--border)] text-xs"
                >
                  <span className="mono font-semibold text-[var(--on-surface)] truncate">{r.route}</span>
                  <div className="flex items-center gap-3 shrink-0 mono text-[11px]">
                    <span className="text-[var(--on-surface-dim)]">{r.count} hits</span>
                    <span className="px-2 py-0.5 rounded bg-[var(--primary-bg)] text-[var(--primary)] font-bold">
                      {r.avgMs}ms
                    </span>
                  </div>
                </div>
              ))}
              {(!load.topRoutes || load.topRoutes.length === 0) && (
                <div className="text-xs text-[var(--on-surface-dim)]">No recent route samples yet.</div>
              )}
            </div>
          )}

          <div className="pt-2 border-t border-[var(--border)]">
            <div className="mono text-[10.5px] uppercase tracking-wider text-[var(--on-surface-dim)] mb-2">
              Recent Request Stream
            </div>
            <div className="max-h-52 overflow-y-auto space-y-1.5 pr-1">
              {(load.recentRequests || []).map((req, idx) => (
                <div
                  key={`${req.route}-${idx}`}
                  className="flex items-center justify-between gap-2 text-[11px] mono px-2.5 py-1.5 rounded-lg bg-[var(--surface)]/65"
                >
                  <span className="truncate text-[var(--on-surface)]">
                    <strong className="text-[var(--primary)]">{req.method}</strong> {req.route}
                  </span>
                  <span className="shrink-0 flex items-center gap-2">
                    <span
                      className={
                        req.status < 400
                          ? 'text-emerald-400'
                          : req.status === 429
                            ? 'text-amber-400'
                            : 'text-rose-400'
                      }
                    >
                      {req.status}
                    </span>
                    <span className="text-[var(--on-surface-dim)]">{req.ms}ms</span>
                    <span className="text-[var(--on-surface-dim)]/70">{req.agoSec}s</span>
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="sp-card p-4 sm:p-5 flex flex-col gap-3">
          <h2 className="font-display text-base font-bold text-[var(--on-surface)] m-0">
            Track Popularity & Live Learner Activity
          </h2>

          <div className="space-y-2">
            {(metrics.goalDistribution || []).map((g) => {
              const maxLearners = Math.max(
                1,
                ...(metrics.goalDistribution || []).map((x) => x.learners || 0)
              )
              const widthPct = Math.max(6, Math.round(((g.learners || 0) / maxLearners) * 100))
              return (
                <div key={g.goalId} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[var(--on-surface)]">{g.title}</span>
                    <span className="mono text-[11px] text-[var(--primary)] font-bold">
                      {g.learners} {g.learners === 1 ? 'track' : 'tracks'}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[var(--surface-mid)] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[var(--primary)] transition-all duration-500"
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                </div>
              )
            })}
          </div>

          <div className="pt-2 border-t border-[var(--border)]">
            <div className="mono text-[10.5px] uppercase tracking-wider text-[var(--on-surface-dim)] mb-2">
              Recent Student Milestones
            </div>
            <div className="max-h-56 overflow-y-auto space-y-2 pr-1">
              {(metrics.recentActivity || []).map((act) => (
                <div
                  key={act.id}
                  className="flex items-start justify-between gap-2 px-3 py-2 rounded-xl bg-[var(--surface-mid)]/55 border border-[var(--border)] text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-[var(--on-surface)]">{act.actor}</div>
                    <div className="text-[var(--on-surface-dim)] text-[11.5px] mt-0.5">{act.text}</div>
                  </div>
                  <span className="mono text-[10px] text-[var(--primary)] shrink-0">
                    {new Date(act.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              ))}
              {(!metrics.recentActivity || metrics.recentActivity.length === 0) && (
                <div className="text-xs text-[var(--on-surface-dim)]">No student activity recorded yet.</div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
