#!/usr/bin/env node

/**
 * Safe SmartPrep smoke & high-concurrency load harness.
 *
 * Refuses production unless --allow-production is explicitly supplied and never mutates data.
 *
 * Examples:
 *   node scripts/load-test.mjs --base https://preview.example.vercel.app/api --requests 1000 --concurrency 100
 *   node scripts/load-test.mjs --base https://preview.example.vercel.app/api --requests 1000 --concurrency 100 --include-auth
 */

const args = Object.fromEntries(
  process.argv.slice(2).reduce((pairs, value, index, values) => {
    if (!value.startsWith('--')) return pairs
    const key = value.slice(2)
    const next = values[index + 1]
    pairs.push([key, next && !next.startsWith('--') ? next : true])
    return pairs
  }, [])
)

const base = String(args.base || 'http://localhost:5000/api').replace(/\/$/, '')
const totalRequests = Math.max(1, Number.parseInt(String(args.requests || '50'), 10) || 50)
const concurrency = Math.max(1, Math.min(200, Number.parseInt(String(args.concurrency || '5'), 10) || 5))

if (base.includes('smartprep-jet.vercel.app') && !args['allow-production']) {
  throw new Error('Refusing production traffic. Use a preview/local target or explicitly pass --allow-production.')
}

let authHeaders = {}
if (args['include-auth']) {
  const loginRes = await fetch(`${base}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: 'ayush', password: 'smartprep123' }),
    signal: AbortSignal.timeout(12_000),
  })
  const loginJson = await loginRes.json()
  const token = loginJson?.data?.accessToken
  if (!token) throw new Error(`Auth bootstrap login failed (${loginRes.status})`)
  authHeaders = { Authorization: `Bearer ${token}` }
}

const endpoints = args['include-auth']
  ? [
      { path: '/health', method: 'GET', auth: false },
      { path: '/goals', method: 'GET', auth: false },
      { path: '/goals', method: 'GET', auth: false },
      { path: '/bootstrap', method: 'GET', auth: true },
      { path: '/progress/leaderboard', method: 'GET', auth: true },
    ]
  : [
      { path: '/health', method: 'GET', auth: false },
      { path: '/goals', method: 'GET', auth: false },
    ]

// Warm Edge/Function once before measuring burst
await Promise.all(
  endpoints.slice(0, 2).map((ep) =>
    fetch(`${base}${ep.path}`, {
      method: ep.method,
      headers: ep.auth ? authHeaders : {},
      signal: AbortSignal.timeout(12_000),
    })
      .then((r) => r.arrayBuffer())
      .catch(() => {})
  )
)

const results = []
let cursor = 0
const startedAll = performance.now()

async function worker() {
  while (true) {
    const index = cursor++
    if (index >= totalRequests) return
    const endpoint = endpoints[index % endpoints.length]
    const started = performance.now()
    try {
      const response = await fetch(`${base}${endpoint.path}`, {
        method: endpoint.method,
        headers: endpoint.auth ? authHeaders : {},
        signal: AbortSignal.timeout(12_000),
      })
      const cache = response.headers.get('x-vercel-cache') || '-'
      await response.arrayBuffer()
      results[index] = {
        ok: response.ok,
        status: response.status,
        ms: Math.round(performance.now() - started),
        endpoint: endpoint.path,
        cache,
      }
    } catch (error) {
      results[index] = {
        ok: false,
        status: 0,
        ms: Math.round(performance.now() - started),
        endpoint: endpoint.path,
        cache: 'ERR',
        error: error instanceof Error ? error.message : String(error),
      }
    }
  }
}

await Promise.all(Array.from({ length: Math.min(concurrency, totalRequests) }, worker))

const wallSec = Math.max(0.001, (performance.now() - startedAll) / 1000)
const successful = results.filter((r) => r.ok)
const status429 = results.filter((r) => r.status === 429).length
const status5xx = results.filter((r) => r.status >= 500 || r.status === 0).length
const cacheHits = results.filter((r) => r.cache === 'HIT' || r.cache === 'STALE').length
const latencies = results.map((r) => r.ms).sort((a, b) => a - b)
const percentile = (p) => latencies[Math.min(latencies.length - 1, Math.floor(latencies.length * p))] || 0

console.table({
  target: base,
  requests: totalRequests,
  concurrency,
  rps: Math.round(totalRequests / wallSec),
  successful: successful.length,
  failed: totalRequests - successful.length,
  status429,
  status5xx,
  edgeCacheHits: cacheHits,
  p50Ms: percentile(0.5),
  p95Ms: percentile(0.95),
  maxMs: latencies.at(-1) || 0,
})

if (successful.length !== totalRequests) process.exitCode = 1
