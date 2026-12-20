import { useCallback } from 'react'
import { useLocation } from 'react-router-dom'
import { Analytics, type BeforeSendEvent } from '@vercel/analytics/react'

/**
 * HashRouter-aware Vercel Web Analytics bridge.
 * Disables default single-pathname auto-tracking (which would lump every `#/route`
 * under `/`) and dispatches explicit pageviews with normalized clean URLs whenever
 * the HashRouter route changes.
 */
export default function RouteAnalytics() {
  const location = useLocation()
  const currentPath = location.pathname || '/'

  const normalizeHashUrl = useCallback((event: BeforeSendEvent): BeforeSendEvent | null => {
    try {
      const parsed = new URL(event.url)
      // Never track internal token/query fragments if any exist; convert `#/route` -> `/route`
      if (parsed.hash.startsWith('#/')) {
        const cleanRoute = parsed.hash.slice(1).split('?')[0] || '/'
        parsed.pathname = cleanRoute
        parsed.hash = ''
        return { ...event, url: parsed.toString() }
      }
    } catch {
      // Fall back to unmodified event if URL parsing fails
    }
    return event
  }, [])

  return (
    <Analytics
      framework="vite"
      route={currentPath}
      path={currentPath}
      beforeSend={normalizeHashUrl}
    />
  )
}
