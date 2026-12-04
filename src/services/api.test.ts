import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { api } from './api'

describe('ApiClient 401 single-flight refresh & retry', () => {
  const originalFetch = globalThis.fetch

  beforeEach(() => {
    vi.restoreAllMocks()
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
  })

  it('refreshes once and retries when a protected endpoint returns 401', async () => {
    let profileCalls = 0
    let refreshCalls = 0

    globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.endsWith('/auth/refresh')) {
        refreshCalls++
        return new Response(
          JSON.stringify({ success: true, data: { user: { id: 'u1' }, accessToken: 'new-token' } }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      }
      if (url.endsWith('/profile')) {
        profileCalls++
        if (profileCalls === 1) {
          return new Response(
            JSON.stringify({ success: false, error: 'TOKEN_EXPIRED', message: 'Token expired' }),
            { status: 401, headers: { 'Content-Type': 'application/json' } }
          )
        }
        return new Response(
          JSON.stringify({ success: true, data: { profile: { id: 'p1', userId: 'u1', dailyStudyHours: 2 } } }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      }
      return new Response(JSON.stringify({ success: false }), { status: 404 })
    }) as any

    const res = await api.getProfile()
    expect(res.success).toBe(true)
    expect(refreshCalls).toBe(1)
    expect(profileCalls).toBe(2)
  })

  it('does not attempt refresh recursion when /auth/login fails with 401', async () => {
    let refreshCalls = 0

    globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.endsWith('/auth/refresh')) refreshCalls++
      return new Response(
        JSON.stringify({ success: false, error: 'INVALID_CREDENTIALS', message: 'Invalid credentials' }),
        { status: 401, headers: { 'Content-Type': 'application/json' } }
      )
    }) as any

    await expect(api.login({ identifier: 'bad', password: 'wrong' })).rejects.toThrow('Invalid credentials')
    expect(refreshCalls).toBe(0)
  })

  it('deduplicates concurrent 401 refreshes into a single /auth/refresh call', async () => {
    let refreshCalls = 0
    const seen = new Set<string>()

    globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.endsWith('/auth/refresh')) {
        refreshCalls++
        await new Promise((r) => setTimeout(r, 15))
        return new Response(
          JSON.stringify({ success: true, data: { user: { id: 'u1' }, accessToken: 'fresh' } }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      }
      if (!seen.has(url)) {
        seen.add(url)
        return new Response(
          JSON.stringify({ success: false, error: 'TOKEN_EXPIRED', message: 'Expired' }),
          { status: 401, headers: { 'Content-Type': 'application/json' } }
        )
      }
      return new Response(JSON.stringify({ success: true, data: {} }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }) as any

    const [p1, p2] = await Promise.all([api.getProfile(), api.getProgress()])
    expect(p1.success).toBe(true)
    expect(p2.success).toBe(true)
    expect(refreshCalls).toBe(1)
  })
})
