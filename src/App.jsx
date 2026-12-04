import { lazy, Suspense, useEffect, useState } from 'react'
import { Routes, Route, Navigate, useLocation } from 'react-router-dom'
import Navbar from './components/Navbar'
import Sidebar from './components/Sidebar'
import BottomNavigation from './components/BottomNavigation'
import CommandPalette from './components/CommandPalette'
import AvengerFXLayer from './components/AvengerFXLayer'
import SpatialDepthLayer from './components/SpatialDepthLayer'
import ThemeBackdrop from './components/ThemeBackdrop'
import { useApp } from './hooks/AppContext'

const Dashboard = lazy(() => import('./pages/Dashboard'))
const Roadmap = lazy(() => import('./pages/Roadmap'))
const Goals = lazy(() => import('./pages/Goals'))
const Assistant = lazy(() => import('./pages/Assistant'))
const Practice = lazy(() => import('./pages/Practice'))
const Leaderboard = lazy(() => import('./pages/Leaderboard'))
const HowItWorks = lazy(() => import('./pages/HowItWorks'))
const Profile = lazy(() => import('./pages/Profile'))
const Landing = lazy(() => import('./pages/Landing'))
const Login = lazy(() => import('./pages/Login'))

function PageFallback() {
  return (
    <div className="w-full py-16 flex items-center justify-center">
      <div className="flex items-center gap-2.5 text-xs text-[var(--on-surface-dim)]">
        <span className="w-2 h-2 rounded-full bg-[var(--primary)] animate-pulse" />
        <span>Loading view...</span>
      </div>
    </div>
  )
}

export default function App() {
  const location = useLocation()
  const { isAuthenticated } = useApp()
  const [cmdOpen, setCmdOpen] = useState(false)

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setCmdOpen(o => !o)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  if (location.pathname === '/login') {
    return (
      <div className="relative min-h-screen text-[var(--on-surface)] antialiased sp-page-enter">
        <ThemeBackdrop />
        <AvengerFXLayer />
        <SpatialDepthLayer />
        <div className="relative z-10">
          <Suspense fallback={<PageFallback />}>
            <Login />
          </Suspense>
        </div>
      </div>
    )
  }

  if (!isAuthenticated) return <Navigate to="/login" replace state={{ from: location.pathname }} />

  const publicHome = location.pathname === '/'
  if (publicHome) {
    return (
      <div className="relative min-h-screen text-[var(--on-surface)] antialiased">
        <ThemeBackdrop />
        <AvengerFXLayer />
        <SpatialDepthLayer />
        <Navbar onOpenCommand={() => setCmdOpen(true)} />
        <CommandPalette open={cmdOpen} onClose={() => setCmdOpen(false)} />
        <main className="relative z-10 pt-16 sp-page-enter">
          <Suspense fallback={<PageFallback />}>
            <Landing />
          </Suspense>
        </main>
      </div>
    )
  }

  return (
    <div className="relative min-h-screen text-[var(--on-surface)] flex flex-col antialiased selection:bg-emerald-500/20 selection:text-emerald-300">
      <ThemeBackdrop />
      <AvengerFXLayer />
      <SpatialDepthLayer />
      <Navbar onOpenCommand={() => setCmdOpen(true)} />
      <Sidebar />
      <CommandPalette open={cmdOpen} onClose={() => setCmdOpen(false)} />
      <main className="relative z-10 flex-1 w-full pt-16 pb-24 lg:pb-12 lg:pl-60 overflow-x-hidden">
        <div key={location.pathname} className="w-full max-w-6xl mx-auto px-4 py-5 sm:px-8 sm:py-8 sp-page-enter">
          <Suspense fallback={<PageFallback />}>
            <Routes>
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/roadmap" element={<Roadmap />} />
              <Route path="/goals" element={<Goals />} />
              <Route path="/assistant" element={<Assistant />} />
              <Route path="/practice" element={<Practice />} />
              <Route path="/leaderboard" element={<Leaderboard />} />
              <Route path="/how-it-works" element={<HowItWorks />} />
              <Route path="/profile" element={<Profile />} />
              <Route path="*" element={<Navigate to="/dashboard" replace />} />
            </Routes>
          </Suspense>
        </div>
      </main>
      <BottomNavigation />
    </div>
  )
}
