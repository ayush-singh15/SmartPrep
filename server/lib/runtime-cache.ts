// SmartPrep Stampede-Proof In-Memory Runtime Cache + Hit/Miss Telemetry
// Coalesces concurrent cold misses (single-flight) so 1,000 simultaneous requests
// trigger at most 1 database query per warm Vercel Fluid Compute instance.

interface CacheEntry<T> {
  value: T
  expiresAt: number
}

const store = new Map<string, CacheEntry<unknown>>()
const inFlight = new Map<string, Promise<unknown>>()
const MAX_ENTRIES = 256

let cacheHits = 0
let cacheMisses = 0
let coalescedHits = 0

export async function getOrLoadCached<T>(
  key: string,
  ttlMs: number,
  loader: () => Promise<T>
): Promise<T> {
  const now = Date.now()
  const hit = store.get(key) as CacheEntry<T> | undefined
  if (hit && hit.expiresAt > now) {
    cacheHits++
    return hit.value
  }

  const pending = inFlight.get(key) as Promise<T> | undefined
  if (pending) {
    coalescedHits++
    return pending
  }

  cacheMisses++
  const promise = (async () => {
    try {
      const fresh = await loader()
      if (store.size >= MAX_ENTRIES) {
        const oldestKey = store.keys().next().value
        if (oldestKey !== undefined) store.delete(oldestKey)
      }
      store.set(key, { value: fresh, expiresAt: Date.now() + ttlMs })
      return fresh
    } finally {
      inFlight.delete(key)
    }
  })()

  inFlight.set(key, promise)
  return promise
}

export function invalidateCachePrefix(prefix: string): void {
  for (const key of store.keys()) {
    if (key.startsWith(prefix)) store.delete(key)
  }
}

export function getCacheStats() {
  const total = cacheHits + coalescedHits + cacheMisses
  const effectiveHits = cacheHits + coalescedHits
  return {
    entries: store.size,
    hits: cacheHits,
    coalescedHits,
    misses: cacheMisses,
    hitRatePct: total > 0 ? Math.round((effectiveHits / total) * 100) : 100,
  }
}
