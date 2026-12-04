import { useEffect, useState } from 'react'
import { Routes, Route, Navigate, useLocation } from 'react-router-dom'
import Navbar from './components/Navbar'
import Sidebar from './components/Sidebar'
import BottomNavigation from './components/BottomNavigation'
import CommandPalette from './components/CommandPalette'
import AvengerFXLayer from './components/AvengerFXLayer'
import SpatialDepthLayer from './components/SpatialDepthLayer'
import ThemeBackdrop from './components/ThemeBackdrop'
import Dashboard from './pages/Dashboard'
import Roadmap from './pages/Roadmap'
import Goals from './pages/Goals'
import Assistant from './pages/Assistant'
import Practice from './pages/Practice'
import Leaderboard from './pages/Leaderboard'
import HowItWorks from './pages/HowItWorks'
import Profile from './pages/Profile'
import Landing from './pages/Landing'
import Login from './pages/Login'
import { useApp } from './hooks/AppContext'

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
          <Login />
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
          <Landing />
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
        </div>
      </main>
      <BottomNavigation />
    </div>
  )
}
