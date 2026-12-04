#!/usr/bin/env node

/**
 * Safe SmartPrep smoke/load harness.
 *
 * Defaults to a local or staging target. It refuses production unless
 * --allow-production is explicitly supplied and never mutates data.
 *
 * Examples:
 *   node scripts/load-test.mjs --base http://localhost:5000/api --requests 100 --concurrency 10
 *   node scripts/load-test.mjs --base https://preview.example.vercel.app/api --requests 50 --concurrency 5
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
const concurrency = Math.max(1, Math.min(50, Number.parseInt(String(args.concurrency || '5'), 10) || 5))

if (base.includes('smartprep-jet.vercel.app') && !args['allow-production']) {
  throw new Error('Refusing production traffic. Use a preview/local target or explicitly pass --allow-production.')
}

const endpoints = [
  { path: '/health', method: 'GET' },
  { path: '/goals', method: 'GET' },
]

const results = []
let cursor = 0

async function worker() {
  while (true) {
    const index = cursor++
    if (index >= totalRequests) return
    const endpoint = endpoints[index % endpoints.length]
    const started = performance.now()
    try {
      const response = await fetch(`${base}${endpoint.path}`, { method: endpoint.method })
      results[index] = {
        ok: response.ok,
        status: response.status,
        ms: Math.round(performance.now() - started),
        endpoint: endpoint.path,
      }
      await response.arrayBuffer()
    } catch (error) {
      results[index] = {
        ok: false,
        status: 0,
        ms: Math.round(performance.now() - started),
        endpoint: endpoint.path,
        error: error instanceof Error ? error.message : String(error),
      }
    }
  }
}

await Promise.all(Array.from({ length: Math.min(concurrency, totalRequests) }, worker))

const successful = results.filter(result => result.ok)
const latencies = results.map(result => result.ms).sort((a, b) => a - b)
const percentile = (p) => latencies[Math.min(latencies.length - 1, Math.floor(latencies.length * p))] || 0

console.table({
  target: base,
  requests: totalRequests,
  concurrency,
  successful: successful.length,
  failed: totalRequests - successful.length,
  p50Ms: percentile(0.5),
  p95Ms: percentile(0.95),
  maxMs: latencies.at(-1) || 0,
})

if (successful.length !== totalRequests) process.exitCode = 1
