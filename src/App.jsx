import { lazy, Suspense, useEffect, useState } from 'react'
import { Routes, Route, Navigate, useLocation } from 'react-router-dom'
import Navbar from './components/Navbar'
import Sidebar from './components/Sidebar'
import BottomNavigation from './components/BottomNavigation'
import SpatialDepthLayer from './components/SpatialDepthLayer'
import ThemeBackdrop from './components/ThemeBackdrop'
import XPToastLayer from './components/XPToastLayer'
import { useApp } from './hooks/AppContext'

const AvengerFXLayer = lazy(() => import('./components/AvengerFXLayer'))
const CommandPalette = lazy(() => import('./components/CommandPalette'))

const loadDashboard = () => import('./pages/Dashboard')
const loadRoadmap = () => import('./pages/Roadmap')
const loadGoals = () => import('./pages/Goals')
const loadAssistant = () => import('./pages/Assistant')
const loadPractice = () => import('./pages/Practice')
const loadLeaderboard = () => import('./pages/Leaderboard')
const loadHowItWorks = () => import('./pages/HowItWorks')
const loadProfile = () => import('./pages/Profile')
const loadMockInterview = () => import('./pages/MockInterview')
const loadResumeReviewer = () => import('./pages/ResumeReviewer')
const loadAlgorithmPlayground = () => import('./pages/AlgorithmPlayground')
const loadAdminDashboard = () => import('./pages/AdminDashboard')
const loadLanding = () => import('./pages/Landing')
const loadLogin = () => import('./pages/Login')

const Dashboard = lazy(loadDashboard)
const Roadmap = lazy(loadRoadmap)
const Goals = lazy(loadGoals)
const Assistant = lazy(loadAssistant)
const Practice = lazy(loadPractice)
const Leaderboard = lazy(loadLeaderboard)
const HowItWorks = lazy(loadHowItWorks)
const Profile = lazy(loadProfile)
const MockInterview = lazy(loadMockInterview)
const ResumeReviewer = lazy(loadResumeReviewer)
const AlgorithmPlayground = lazy(loadAlgorithmPlayground)
const AdminDashboard = lazy(loadAdminDashboard)
const Landing = lazy(loadLanding)
const Login = lazy(loadLogin)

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
  const { isAuthenticated, fxEnabled } = useApp()
  const [cmdOpen, setCmdOpen] = useState(false)
  const [fxReady, setFxReady] = useState(false)

  // Defer decorative FX layer + warm route chunks until after First Contentful Paint / idle
  useEffect(() => {
    const schedule = window.requestIdleCallback
      ? (cb) => window.requestIdleCallback(cb, { timeout: 1200 })
      : (cb) => window.setTimeout(cb, 450)
    const cancel = window.cancelIdleCallback || window.clearTimeout

    const fxHandle = schedule(() => setFxReady(true))
    const preloadTimer = window.setTimeout(() => {
      if (isAuthenticated) {
        loadDashboard()
        loadRoadmap()
        loadPractice()
        loadAssistant()
        loadGoals()
        loadLeaderboard()
      }
    }, 900)

    return () => {
      cancel(fxHandle)
      window.clearTimeout(preloadTimer)
    }
  }, [isAuthenticated])

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setCmdOpen((o) => !o)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const fxOverlay = fxReady && fxEnabled ? (
    <Suspense fallback={null}>
      <AvengerFXLayer />
    </Suspense>
  ) : null

  const commandModal = cmdOpen ? (
    <Suspense fallback={null}>
      <CommandPalette open={cmdOpen} onClose={() => setCmdOpen(false)} />
    </Suspense>
  ) : null

  if (location.pathname === '/login') {
    return (
      <div className="relative min-h-screen text-[var(--on-surface)] antialiased sp-page-enter">
        <ThemeBackdrop />
        {fxOverlay}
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
        {fxOverlay}
        <SpatialDepthLayer />
        <Navbar onOpenCommand={() => setCmdOpen(true)} />
        {commandModal}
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
      {fxOverlay}
      <SpatialDepthLayer />
      <XPToastLayer />
      <Navbar onOpenCommand={() => setCmdOpen(true)} />
      <Sidebar />
      {commandModal}
      <main className="relative z-10 flex-1 w-full pt-16 pb-24 lg:pb-12 lg:pl-60 overflow-x-hidden">
        <div key={location.pathname} className="w-full max-w-6xl mx-auto px-4 py-5 sm:px-8 sm:py-8 sp-page-enter">
          <Suspense fallback={<PageFallback />}>
            <Routes>
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/roadmap" element={<Roadmap />} />
              <Route path="/goals" element={<Goals />} />
              <Route path="/assistant" element={<Assistant />} />
              <Route path="/practice" element={<Practice />} />
              <Route path="/interview" element={<MockInterview />} />
              <Route path="/resume" element={<ResumeReviewer />} />
              <Route path="/algorithms" element={<AlgorithmPlayground />} />
              <Route path="/leaderboard" element={<Leaderboard />} />
              <Route path="/admin" element={<AdminDashboard />} />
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
