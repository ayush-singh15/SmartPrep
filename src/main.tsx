import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import { AppProvider } from './hooks/AppContext'
import App from './App'
import { ErrorBoundary } from './components/ErrorBoundary'
import RouteAnalytics from './components/RouteAnalytics'
import './index.css'

// Ensure non-blocking async font stylesheets activate even under strict CSP environments
document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"][media="print"]').forEach((link) => {
  link.media = 'all'
})

// Register lightweight offline shell service worker in production
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {})
  })
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <HashRouter>
        <RouteAnalytics />
        <AppProvider>
          <App />
        </AppProvider>
      </HashRouter>
    </ErrorBoundary>
  </StrictMode>
)
