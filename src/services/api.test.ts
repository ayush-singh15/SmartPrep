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

  it('normalizes failed /auth/refresh into a 401 SESSION_EXPIRED error', async () => {
    globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.endsWith('/auth/refresh')) {
        return new Response(
          JSON.stringify({ success: false, error: 'VALIDATION_ERROR', message: 'No cookie' }),
          { status: 400, headers: { 'Content-Type': 'application/json' } }
        )
      }
      return new Response(
        JSON.stringify({ success: false, error: 'TOKEN_EXPIRED', message: 'Expired' }),
        { status: 401, headers: { 'Content-Type': 'application/json' } }
      )
    }) as any

    await expect(api.queryMentor({ message: 'hi' })).rejects.toMatchObject({
      status: 401,
      code: 'SESSION_EXPIRED',
    })
  })

  it('attaches stored Bearer token and updates localStorage on refresh', async () => {
    const store = new Map<string, string>()
    vi.mocked(localStorage.getItem).mockImplementation((k: string) => store.get(k) ?? null)
    vi.mocked(localStorage.setItem).mockImplementation((k: string, v: string) => { store.set(k, v) })
    vi.mocked(localStorage.removeItem).mockImplementation((k: string) => { store.delete(k) })

    localStorage.setItem('smartprep_auth', JSON.stringify({ userId: 'u1', token: 'old-jwt' }))
    const authHeaders: Array<string | null> = []
    let calls = 0

    globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      const h = new Headers(init?.headers)
      authHeaders.push(h.get('Authorization'))
      if (url.endsWith('/auth/refresh')) {
        return new Response(
          JSON.stringify({ success: true, data: { user: { id: 'u1' }, accessToken: 'rotated-jwt' } }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      }
      calls++
      if (calls === 1) {
        return new Response(
          JSON.stringify({ success: false, error: 'TOKEN_EXPIRED', message: 'Expired' }),
          { status: 401, headers: { 'Content-Type': 'application/json' } }
        )
      }
      return new Response(JSON.stringify({ success: true, data: { configured: true, provider: 'groq', model: 'm' } }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }) as any

    const res = await api.getAIStatus()
    expect(res.success).toBe(true)
    expect(authHeaders[0]).toBe('Bearer old-jwt')
    expect(authHeaders[2]).toBe('Bearer rotated-jwt')
    expect(JSON.parse(localStorage.getItem('smartprep_auth') || '{}').token).toBe('rotated-jwt')
    localStorage.removeItem('smartprep_auth')
  })

  it('clears stored auth and dispatches smartprep:session-expired when refresh fails', async () => {
    const store = new Map<string, string>()
    vi.mocked(localStorage.getItem).mockImplementation((k: string) => store.get(k) ?? null)
    vi.mocked(localStorage.setItem).mockImplementation((k: string, v: string) => { store.set(k, v) })
    vi.mocked(localStorage.removeItem).mockImplementation((k: string) => { store.delete(k) })

    localStorage.setItem('smartprep_auth', JSON.stringify({ userId: 'u-stale', token: 'expired-jwt' }))
    localStorage.setItem('smartprep_user', JSON.stringify({ id: 'u-stale', name: 'Priya' }))

    let eventFired = false
    const onExpired = () => { eventFired = true }
    window.addEventListener('smartprep:session-expired', onExpired)

    globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.endsWith('/auth/refresh')) {
        return new Response(
          JSON.stringify({ success: false, error: 'INVALID_TOKEN', message: 'Refresh expired' }),
          { status: 401, headers: { 'Content-Type': 'application/json' } }
        )
      }
      return new Response(
        JSON.stringify({ success: false, error: 'TOKEN_EXPIRED', message: 'Expired' }),
        { status: 401, headers: { 'Content-Type': 'application/json' } }
      )
    }) as any

    await expect(api.getProfile()).rejects.toMatchObject({ status: 401, code: 'SESSION_EXPIRED' })
    expect(localStorage.getItem('smartprep_auth')).toBeNull()
    expect(localStorage.getItem('smartprep_user')).toBeNull()
    expect(eventFired).toBe(true)
    window.removeEventListener('smartprep:session-expired', onExpired)
  })

  it('omits credentials and Authorization header on public getGoals() for Edge CDN caching', async () => {
    const store = new Map<string, string>([['smartprep_auth', JSON.stringify({ userId: 'u1', token: 'jwt-123' })]])
    vi.mocked(localStorage.getItem).mockImplementation((k: string) => store.get(k) ?? null)

    let capturedInit: RequestInit | undefined
    globalThis.fetch = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      capturedInit = init
      return new Response(JSON.stringify({ success: true, data: { goals: [] } }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }) as any

    const res = await api.getGoals()
    expect(res.success).toBe(true)
    expect(capturedInit?.credentials).toBe('omit')
    expect(new Headers(capturedInit?.headers).get('Authorization')).toBeNull()
  })

  it('coalesces 1,000 concurrent cold misses into a single loader execution in runtime-cache', async () => {
    const { getOrLoadCached, invalidateCachePrefix } = await import('../../server/lib/runtime-cache')
    invalidateCachePrefix('stampede:')
    let dbQueries = 0

    const results = await Promise.all(
      Array.from({ length: 1000 }, () =>
        getOrLoadCached('stampede:goals', 60_000, async () => {
          dbQueries++
          await new Promise((r) => setTimeout(r, 15))
          return [{ id: 'backend-developer' }]
        })
      )
    )

    expect(dbQueries).toBe(1)
    expect(results).toHaveLength(1000)
    expect(results[999][0].id).toBe('backend-developer')
  })
})
