import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate, useLocation } from 'react-router-dom'
import { useApp } from '../hooks/AppContext'
import ThemeToggle from './ThemeToggle'
import HeroThemePicker from './HeroThemePicker'
import BrandLogo from './BrandLogo'
import { sound } from '../utils/sound'

export default function Navbar({ onOpenCommand } = {}) {
  const { profile, user, progress, auth, logout, viewMode, setViewMode, isSmartphoneMode } = useApp()
  const displayName = user?.name || auth?.name || profile?.name || 'Student'
  const navigate = useNavigate()
  const location = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef(null)
  const sheetRef = useRef(null)

  useEffect(() => {
    if (!menuOpen) return
    const close = (e) => {
      if (menuRef.current?.contains(e.target) || sheetRef.current?.contains(e.target)) return
      setMenuOpen(false)
    }
    const esc = (e) => { if (e.key === 'Escape') setMenuOpen(false) }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc) }
  }, [menuOpen])

  async function handleSignOut() {
    sound.playPop()
    setMenuOpen(false)
    await logout()
    navigate('/login', { replace: true })
  }

  const goalLabel = (progress?.goalId || 'backend-developer')
    .split('-').map(w => w[0].toUpperCase() + w.slice(1)).join(' ').replace('Developer', 'Dev')

  const pageTitle =
    location.pathname === '/' ? 'Home' :
    location.pathname === '/dashboard' ? 'My week' :
    location.pathname === '/roadmap' ? 'My Roadmap' :
    location.pathname === '/goals' ? 'Career Targets' :
    location.pathname === '/practice' ? 'Practice' :
    location.pathname === '/leaderboard' ? 'Leaderboard' :
    location.pathname === '/resume' ? 'Resume AI' :
    location.pathname === '/algorithms' ? 'Algo Playground' :
    location.pathname === '/interview' ? 'Mock Interview' :
    location.pathname === '/admin' ? 'Live Telemetry' :
    location.pathname === '/assistant' ? 'Study guide' :
    location.pathname === '/how-it-works' ? 'Documentation' :
    location.pathname === '/profile' ? 'Profile & Settings' : 'SmartPrep'

  const showBackButton = location.pathname !== '/' && location.pathname !== '/dashboard'

  function handleBack() {
    sound.playPop()
    if (window.history.state && typeof window.history.state.idx === 'number' && window.history.state.idx > 0) {
      navigate(-1)
    } else {
      navigate('/dashboard')
    }
  }

  return (
    <header className="fixed top-0 inset-x-0 h-16 z-50 bg-[var(--surface)]/80 backdrop-blur-xl border-b border-[var(--border)] px-2.5 sm:px-6 shadow-[0_8px_30px_-18px_var(--primary-glow)]">
      <div className="h-full max-w-7xl mx-auto flex items-center justify-between gap-1.5 sm:gap-3 min-w-0">
        {/* Back Button + Brand */}
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 shrink overflow-hidden">
          {showBackButton && (
            <button
              type="button"
              onClick={handleBack}
              aria-label="Go back"
              title="Go back"
              className="w-8 h-8 shrink-0 rounded-lg border border-[var(--border)] bg-[var(--surface-mid)] hover:border-[var(--border-bright)] flex items-center justify-center text-[var(--on-surface)] transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">arrow_back</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              sound.playPop()
              navigate('/')
            }}
            title="Go to SmartPrep Landing Page"
            className="flex items-center cursor-pointer min-w-0 shrink overflow-hidden text-left"
          >
            <BrandLogo size={30} subtitle={pageTitle} compact className="min-w-0" />
          </button>
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          {/* Quick Command Palette Trigger (desktop >= 1024px) */}
          {onOpenCommand && !isSmartphoneMode && (
            <button
              type="button"
              onClick={() => {
                sound.playPop()
                onOpenCommand()
              }}
              className="sp-cmdk-trigger hidden lg:inline-flex"
              aria-label="Open quick command palette"
            >
              <span className="material-symbols-outlined text-[16px]">search</span>
              <span>Quick jump</span>
              <kbd className="sp-cmdk-kbd">Ctrl K</kbd>
            </button>
          )}
          {/* Active Goal Pill (quiet chrome — hidden on narrow/phone widths to keep header uncluttered) */}
          {!isSmartphoneMode && (
            <div className="hidden md:flex items-center gap-2 px-2.5 py-1 rounded-full bg-[var(--surface-mid)] border border-[var(--border)] text-xs">
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--primary)] shrink-0" />
              <span className="text-[var(--on-surface)] font-medium truncate max-w-[110px] lg:max-w-[140px]">
                {goalLabel}
              </span>
              <span className="text-[var(--primary)] font-semibold font-mono shrink-0">
                {progress?.overallPercent || 0}%
              </span>
            </div>
          )}

          {/* Dedicated Smartphone / Desktop Edition Quick Switcher */}
          <div
            role="group"
            aria-label="Switch between Smartphone and Desktop editions"
            className="inline-flex items-center p-0.5 rounded-full border border-[var(--border)] bg-[var(--surface-mid)] shrink-0"
          >
            <button
              type="button"
              onClick={() => {
                sound.playPop()
                setViewMode('mobile')
              }}
              title="Switch to Smartphone Edition"
              aria-pressed={isSmartphoneMode}
              className={`inline-flex items-center gap-1 h-7 px-1.5 sm:px-2 rounded-full text-[11px] font-semibold transition-all active:scale-95 ${
                isSmartphoneMode
                  ? 'bg-[var(--primary)] text-white shadow-sm'
                  : 'text-[var(--on-surface-dim)] hover:text-[var(--on-surface)]'
              }`}
            >
              <span className="material-symbols-outlined text-[15px]">smartphone</span>
              <span className="hidden lg:inline">Phone</span>
            </button>
            <button
              type="button"
              onClick={() => {
                sound.playPop()
                setViewMode('desktop')
              }}
              title="Switch to Desktop Edition"
              aria-pressed={!isSmartphoneMode}
              className={`inline-flex items-center gap-1 h-7 px-1.5 sm:px-2 rounded-full text-[11px] font-semibold transition-all active:scale-95 ${
                !isSmartphoneMode
                  ? 'bg-[var(--primary)] text-white shadow-sm'
                  : 'text-[var(--on-surface-dim)] hover:text-[var(--on-surface)]'
              }`}
            >
              <span className="material-symbols-outlined text-[15px]">desktop_windows</span>
              <span className="hidden lg:inline">Desktop</span>
            </button>
          </div>

          <HeroThemePicker />
          <ThemeToggle />

          {/* Profile Avatar + Account Menu (mobile bottom-sheet + desktop dropdown) */}
          <div className="relative shrink-0" ref={menuRef}>
            <button
              id="account-menu-btn"
              type="button"
              onClick={() => {
                sound.playPop()
                setMenuOpen(o => !o)
              }}
              title="Account, Switch Account & Sign Out"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              className="inline-flex items-center gap-0.5 sm:gap-1 h-8 sm:h-9 pl-1 pr-1 sm:pr-1.5 rounded-full border border-[var(--border)] bg-[var(--surface-mid)] hover:border-[var(--border-bright)] transition-all active:scale-95"
            >
              <span className="w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-[var(--primary-gradient)] flex items-center justify-center text-white font-bold text-[11px] sm:text-xs shadow-sm shrink-0">
                {displayName[0].toUpperCase()}
              </span>
              <span className="material-symbols-outlined text-[15px] text-[var(--on-surface-dim)]">
                expand_more
              </span>
            </button>
            {menuOpen && typeof document !== 'undefined' && createPortal(
              <>
                <div
                  className="fixed inset-0 z-[110] bg-black/50 backdrop-blur-xs sm:bg-transparent sm:backdrop-blur-none"
                  onClick={() => setMenuOpen(false)}
                  aria-hidden="true"
                />
                <div
                  ref={sheetRef}
                  role="menu"
                  className="sp-fadein sp-spatial-sheet fixed inset-x-3 bottom-4 sm:inset-x-auto sm:bottom-auto sm:top-[70px] sm:right-6 sm:w-72 rounded-2xl border border-[var(--border-bright)] shadow-2xl overflow-hidden z-[120]"
                  style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
                >
                  <div className="sm:hidden w-10 h-1 rounded-full bg-[var(--on-surface-dim)]/30 mx-auto mt-2.5" />
                  <div className="px-4 py-3 border-b border-[var(--border)] flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[var(--on-surface)] truncate">{displayName}</div>
                      <div className="mono text-[11px] text-[var(--primary)] truncate font-semibold">
                        {auth?.username ? `@${auth.username}` : (user?.username ? `@${user.username}` : (auth?.email || 'Student'))}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setMenuOpen(false)}
                      className="sm:hidden w-7 h-7 rounded-lg flex items-center justify-center text-[var(--on-surface-dim)]"
                      aria-label="Close account menu"
                    >
                      <span className="material-symbols-outlined text-[18px]">close</span>
                    </button>
                  </div>

                  {/* Prominent Switch Account & Sign Out actions — always visible on mobile */}
                  <div className="grid grid-cols-2 gap-2 p-3 border-b border-[var(--border)] bg-[var(--surface-mid)]/45">
                    <button
                      id="menu-switch"
                      type="button"
                      role="menuitem"
                      onClick={handleSignOut}
                      className="flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg border border-[var(--border)] bg-[var(--surface-low)]/80 text-xs font-semibold text-[var(--on-surface)] hover:border-[var(--border-bright)] transition-colors active:scale-95"
                    >
                      <span className="material-symbols-outlined text-[16px] text-[var(--primary)]">switch_account</span>
                      <span>Switch</span>
                    </button>
                    <button
                      id="menu-signout"
                      type="button"
                      role="menuitem"
                      onClick={handleSignOut}
                      className="flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg border border-[var(--error)]/40 bg-[var(--error-bg)] text-xs font-semibold text-[var(--error)] hover:bg-[var(--error)]/20 transition-colors active:scale-95"
                    >
                      <span className="material-symbols-outlined text-[16px]">logout</span>
                      <span>Sign out</span>
                    </button>
                  </div>

                  <div className="max-h-[46dvh] sm:max-h-none overflow-y-auto overscroll-contain">
                    <MenuItem id="menu-landing" icon="public" label="Landing Page" onClick={() => { setMenuOpen(false); navigate('/') }} />
                    <MenuItem id="menu-interview" icon="record_voice_over" label="AI Mock Interview" onClick={() => { setMenuOpen(false); navigate('/interview') }} />
                    <MenuItem id="menu-admin" icon="monitoring" label="Admin & Load Telemetry" onClick={() => { setMenuOpen(false); navigate('/admin') }} />
                    <MenuItem id="menu-profile" icon="person" label="Profile & Settings" onClick={() => { setMenuOpen(false); navigate('/profile') }} />
                    <MenuItem id="menu-goals" icon="explore" label="Career goals" onClick={() => { setMenuOpen(false); navigate('/goals') }} />
                    <MenuItem id="menu-how" icon="help_outline" label="How it works" onClick={() => { setMenuOpen(false); navigate('/how-it-works') }} />
                    <div className="px-4 py-2.5 border-t border-[var(--border)] bg-[var(--surface-mid)]/35">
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
                            className={`min-w-0 flex items-center justify-center gap-1 py-1.5 px-1 rounded-lg text-[10.5px] font-semibold border transition-all active:scale-95 ${
                              viewMode === m.id
                                ? 'border-[var(--border-bright)] bg-[var(--primary-bg)] text-[var(--primary)]'
                                : 'border-[var(--border)] bg-[var(--surface-low)]/75 text-[var(--on-surface-dim)]'
                            }`}
                          >
                            <span className="material-symbols-outlined text-[14px]">{m.icon}</span>
                            <span className="truncate">{m.label}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </>,
              document.body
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

