import { Ratelimit } from '@upstash/ratelimit'
import { Redis } from '@upstash/redis'

const redisUrl = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL
const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN

const redis = redisUrl && redisToken
  ? new Redis({ url: redisUrl, token: redisToken })
  : null

const limiters = new Map<string, Ratelimit>()
const ephemeralCache = new Map<string, number>()

function getLimiter(name: string, requests: number, window: Parameters<typeof Ratelimit.slidingWindow>[1]) {
  if (!redis) return null
  const existing = limiters.get(name)
  if (existing) return existing
  const limiter = new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(requests, window),
    prefix: `smartprep:${name}`,
    analytics: false,
    ephemeralCache,
  })
  limiters.set(name, limiter)
  return limiter
}

const REDIS_TIMEOUT_MS = 1_200

export async function checkDistributedLimit(
  name: string,
  identifier: string,
  requests: number,
  window: Parameters<typeof Ratelimit.slidingWindow>[1],
) {
  const limiter = getLimiter(name, requests, window)
  if (!limiter) return { success: true, remaining: requests, reset: Date.now() + 60_000, distributed: false }
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    const result = await Promise.race([
      limiter.limit(identifier),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('Upstash timeout')), REDIS_TIMEOUT_MS)
      }),
    ])
    return { success: result.success, remaining: result.remaining, reset: result.reset, distributed: true }
  } catch (err) {
    console.warn(`Upstash rate limit (${name}) unavailable, falling back to local limiter:`, err)
    return { success: true, remaining: requests, reset: Date.now() + 60_000, distributed: false }
  } finally {
    if (timer) clearTimeout(timer)
  }
}

export const hasDistributedRateLimit = Boolean(redis)
