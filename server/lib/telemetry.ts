// SmartPrep Live Request Load & Active Learner Telemetry Collector
// Bounded ring-buffer (O(1), zero memory leak, zero PII) for Admin Load Dashboard & Live Study Pulse.

import type { Request, Response, NextFunction } from 'express'
import { getCacheStats } from './runtime-cache.js'

interface RequestSample {
  method: string
  route: string
  status: number
  ms: number
  ts: number
}

interface ActiveHeartbeat {
  lastSeen: number
  goalId?: string
}

const MAX_SAMPLES = 500
const samples: RequestSample[] = []
let sampleWriteIdx = 0
let totalRequestsServed = 0

const activeLearners = new Map<string, ActiveHeartbeat>()
const MAX_ACTIVE_TRACKED = 2500
const ACTIVE_WINDOW_MS = 15 * 60 * 1000 // 15 minutes

function normalizeRoute(rawPath: string): string {
  const clean = rawPath.split('?')[0] || '/'
  return clean
    .replace(/\/[a-z0-9]{20,}/gi, '/:id')
    .replace(/\/\d+/g, '/:num')
    .slice(0, 80)
}

export function recordLearnerHeartbeat(userId: string, goalId?: string): void {
  if (!userId) return
  if (!activeLearners.has(userId) && activeLearners.size >= MAX_ACTIVE_TRACKED) {
    const firstKey = activeLearners.keys().next().value
    if (firstKey) activeLearners.delete(firstKey)
  }
  activeLearners.set(userId, {
    lastSeen: Date.now(),
    goalId: goalId || activeLearners.get(userId)?.goalId,
  })
}

export function getActiveHeartbeatCount(windowMs = ACTIVE_WINDOW_MS): number {
  const cutoff = Date.now() - windowMs
  let count = 0
  for (const [key, val] of activeLearners.entries()) {
    if (val.lastSeen >= cutoff) {
      count++
    } else if (val.lastSeen < Date.now() - ACTIVE_WINDOW_MS * 2) {
      activeLearners.delete(key)
    }
  }
  return count
}

export function telemetryMiddleware(req: Request, res: Response, next: NextFunction): void {
  const started = performance.now()
  res.on('finish', () => {
    totalRequestsServed++
    const ms = Math.max(1, Math.round(performance.now() - started))
    const entry: RequestSample = {
      method: req.method,
      route: normalizeRoute(req.originalUrl || req.path || '/api'),
      status: res.statusCode,
      ms,
      ts: Date.now(),
    }
    if (samples.length < MAX_SAMPLES) {
      samples.push(entry)
    } else {
      samples[sampleWriteIdx % MAX_SAMPLES] = entry
      sampleWriteIdx = (sampleWriteIdx + 1) % MAX_SAMPLES
    }
    if (req.userId) {
      recordLearnerHeartbeat(req.userId)
    }
  })
  next()
}

export function getLiveLoadSnapshot() {
  const now = Date.now()
  const oneMinAgo = now - 60_000
  const fifteenMinAgo = now - 15 * 60_000

  const recent15m = samples.filter((s) => s.ts >= fifteenMinAgo).sort((a, b) => b.ts - a.ts)
  const recent1m = recent15m.filter((s) => s.ts >= oneMinAgo)

  const latencies = recent15m.map((s) => s.ms).sort((a, b) => a - b)
  const pct = (p: number) =>
    latencies.length > 0 ? latencies[Math.min(latencies.length - 1, Math.floor(latencies.length * p))] : 0
  const avgMs =
    latencies.length > 0 ? Math.round(latencies.reduce((acc, v) => acc + v, 0) / latencies.length) : 0

  let ok2xx = 0
  let client4xx = 0
  let rateLimited429 = 0
  let server5xx = 0
  const routeMap = new Map<string, { count: number; totalMs: number; errors: number }>()

  for (const s of recent15m) {
    if (s.status >= 200 && s.status < 400) ok2xx++
    else if (s.status === 429) rateLimited429++
    else if (s.status >= 400 && s.status < 500) client4xx++
    else if (s.status >= 500) server5xx++

    const key = `${s.method} ${s.route}`
    const prev = routeMap.get(key) || { count: 0, totalMs: 0, errors: 0 }
    prev.count++
    prev.totalMs += s.ms
    if (s.status >= 500) prev.errors++
    routeMap.set(key, prev)
  }

  const topRoutes = Array.from(routeMap.entries())
    .map(([route, info]) => ({
      route,
      count: info.count,
      avgMs: Math.round(info.totalMs / info.count),
      errors: info.errors,
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 8)

  const mem = process.memoryUsage()

  return {
    totalRequestsServed,
    requestsLast1m: recent1m.length,
    requestsLast15m: recent15m.length,
    rpm: recent1m.length,
    avgLatencyMs: avgMs,
    p50LatencyMs: pct(0.5),
    p95LatencyMs: pct(0.95),
    maxLatencyMs: latencies.at(-1) || 0,
    statusBreakdown: {
      ok2xx,
      client4xx,
      rateLimited429,
      server5xx,
    },
    activeHeartbeats15m: getActiveHeartbeatCount(15 * 60_000),
    activeHeartbeats5m: getActiveHeartbeatCount(5 * 60_000),
    cache: getCacheStats(),
    topRoutes,
    recentRequests: recent15m.slice(0, 14).map((s) => ({
      method: s.method,
      route: s.route,
      status: s.status,
      ms: s.ms,
      agoSec: Math.max(0, Math.round((now - s.ts) / 1000)),
    })),
    runtime: {
      uptimeSec: Math.round(process.uptime()),
      memoryRssMb: Math.round((mem.rss / (1024 * 1024)) * 10) / 10,
      heapUsedMb: Math.round((mem.heapUsed / (1024 * 1024)) * 10) / 10,
      heapTotalMb: Math.round((mem.heapTotal / (1024 * 1024)) * 10) / 10,
      nodeVersion: process.version,
      region: process.env.VERCEL_REGION || 'local',
      environment: process.env.NODE_ENV || 'development',
    },
  }
}
