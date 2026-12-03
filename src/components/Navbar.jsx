import { useEffect, useRef, useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { useApp } from '../hooks/AppContext'
import ThemeToggle from './ThemeToggle'
import HeroThemePicker from './HeroThemePicker'
import BrandLogo from './BrandLogo'
import { sound } from '../utils/sound'

export default function Navbar({ onOpenCommand } = {}) {
  const { profile, progress, auth, logout, viewMode, setViewMode } = useApp()
  const navigate = useNavigate()
  const location = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef(null)

  useEffect(() => {
    if (!menuOpen) return
    const close = (e) => { if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false) }
    const esc = (e) => { if (e.key === 'Escape') setMenuOpen(false) }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc) }
  }, [menuOpen])

  function handleSignOut() {
    sound.playPop()
    setMenuOpen(false)
    logout()
    navigate('/login', { replace: true })
  }

  const goalLabel = (progress?.goalId || 'backend-developer')
    .split('-').map(w => w[0].toUpperCase() + w.slice(1)).join(' ').replace('Developer', 'Dev')

  const pageTitle =
    location.pathname === '/' ? 'Home' :
    location.pathname === '/dashboard' ? 'My week' :
    location.pathname === '/roadmap' ? 'My Roadmap' :
    location.pathname === '/goals' ? 'Career Targets' :
    location.pathname === '/assistant' ? 'Study guide' :
    location.pathname === '/how-it-works' ? 'Documentation' :
    location.pathname === '/profile' ? 'Profile & Settings' : 'SmartPrep'

  return (
    <header className="fixed top-0 inset-x-0 h-16 z-50 bg-[var(--surface)]/80 backdrop-blur-xl border-b border-[var(--border)] px-3 sm:px-6 shadow-[0_8px_30px_-18px_var(--primary-glow)]">
      <div className="h-full max-w-7xl mx-auto flex items-center justify-between gap-4">
        {/* Brand — taps return cleanly to Landing Page */}
        <button
          type="button"
          onClick={() => {
            sound.playPop()
            navigate('/')
          }}
          title="Go to SmartPrep Landing Page"
          className="flex items-center cursor-pointer shrink-0 text-left"
        >
          <BrandLogo size={32} subtitle={pageTitle} compact />
        </button>

        {/* Right Controls */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          {/* Quick Command Palette Trigger */}
          {onOpenCommand && (
            <button
              type="button"
              onClick={() => {
                sound.playPop()
                onOpenCommand()
              }}
              className="sp-cmdk-trigger hidden md:inline-flex"
              aria-label="Open quick command palette"
            >
              <span className="material-symbols-outlined text-[16px]">search</span>
              <span>Quick jump</span>
              <kbd className="sp-cmdk-kbd">Ctrl K</kbd>
            </button>
          )}
          {/* Active Goal Pill (hidden on very small mobile) */}
          <div className="hidden sm:flex items-center gap-2 px-3 py-1 rounded-full bg-[var(--surface-mid)] border border-[var(--border)] text-xs shadow-inner">
            <span className="w-2 h-2 rounded-full bg-[var(--primary)] animate-pulse" />
            <span className="mono text-[var(--on-surface)] font-medium truncate max-w-[140px]">
              {goalLabel}
            </span>
            <span className="text-[var(--primary)] font-bold font-mono">
              {progress?.overallPercent || 0}%
            </span>
          </div>

          <HeroThemePicker />
          <ThemeToggle />

          {/* Profile Avatar + account menu */}
          <div className="relative" ref={menuRef}>
            <button
              id="account-menu-btn"
              onClick={() => {
                sound.playPop()
                setMenuOpen(o => !o)
              }}
              title="Account"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              className="w-8 h-8 rounded-full bg-[var(--primary-gradient)] flex items-center justify-center text-white font-bold text-xs shadow-sm hover:ring-2 hover:ring-[var(--primary)]/40 transition-all"
            >
              {(profile?.name || 'A')[0].toUpperCase()}
            </button>
            {menuOpen && (
              <div role="menu" className="sp-fadein absolute right-0 mt-2 w-60 rounded-xl border border-[var(--border)] bg-[var(--surface-low)] shadow-2xl overflow-hidden">
                <div className="px-4 py-3 border-b border-[var(--border)]">
                  <div className="text-sm font-semibold text-[var(--on-surface)] truncate">{profile?.name || 'Student'}</div>
                  <div className="mono text-[11px] text-[var(--primary)] truncate font-semibold">
                    {auth?.username ? `@${auth.username}` : (auth?.email || 'Student')}
                  </div>
                </div>
                <MenuItem id="menu-landing" icon="public" label="Landing Page" onClick={() => { setMenuOpen(false); navigate('/') }} />
                <MenuItem id="menu-profile" icon="person" label="Profile & Settings" onClick={() => { setMenuOpen(false); navigate('/profile') }} />
                <MenuItem id="menu-goals" icon="explore" label="Career goals" onClick={() => { setMenuOpen(false); navigate('/goals') }} />
                <MenuItem id="menu-how" icon="help_outline" label="How it works" onClick={() => { setMenuOpen(false); navigate('/how-it-works') }} />
                <div className="px-4 py-2.5 border-y border-[var(--border)] bg-[var(--surface-mid)]/60">
                  <div className="mono text-[10px] font-bold uppercase tracking-wider text-[var(--on-surface-dim)] mb-1.5">
                    Display Mode
                  </div>
                  <div className="grid grid-cols-3 gap-1">
                    {[
                      { id: 'auto', label: 'Auto', icon: 'devices' },
                      { id: 'mobile', label: 'Phone', icon: 'smartphone' },
                      { id: 'desktop', label: 'Desktop', icon: 'desktop_windows' },
                    ].map(m => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          sound.playPop()
                          setViewMode(m.id)
                        }}
                        className={`flex items-center justify-center gap-1 py-1.5 px-1.5 rounded-lg text-[11px] font-semibold border transition-all ${
                          viewMode === m.id
                            ? 'border-[var(--border-bright)] bg-[var(--primary-bg)] text-[var(--primary)]'
                            : 'border-[var(--border)] bg-[var(--surface-low)] text-[var(--on-surface-dim)]'
                        }`}
                      >
                        <span className="material-symbols-outlined text-[14px]">{m.icon}</span>
                        <span>{m.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
                <MenuItem id="menu-switch" icon="switch_account" label="Switch account" onClick={handleSignOut} />
                <MenuItem id="menu-signout" icon="logout" label="Sign out" danger onClick={handleSignOut} />
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  )
}

function MenuItem({ id, icon, label, onClick, danger }) {
  return (
    <button
      id={id}
      role="menuitem"
      onClick={onClick}
      className={`w-full flex items-center gap-3 px-4 py-2.5 text-sm text-left transition-colors hover:bg-[var(--surface-mid)] ${
        danger ? 'text-[var(--error)]' : 'text-[var(--on-surface)]'
      }`}
    >
      <span className="material-symbols-outlined text-[18px]">{icon}</span>
      {label}
    </button>
  )
}

