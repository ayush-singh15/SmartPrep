import { useLocation, useNavigate } from 'react-router-dom'
import { useApp } from '../hooks/AppContext'
import { sound } from '../utils/sound'

const MOBILE_TABS = [
  { path: '/dashboard',   icon: 'home',         label: 'Home' },
  { path: '/roadmap',     icon: 'route',        label: 'Path' },
  { path: '/practice',    icon: 'checklist',    label: 'Practice' },
  { path: '/assistant',   icon: 'forum',        label: 'Mentor' },
  { path: '/leaderboard', icon: 'emoji_events', label: 'Ranks' },
]

export default function BottomNavigation() {
  const location = useLocation()
  const navigate = useNavigate()
  const { isSmartphoneMode, viewMode } = useApp()

  if (!isSmartphoneMode && viewMode === 'desktop') return null

  return (
    <nav
      aria-label="Mobile navigation"
      className={`${isSmartphoneMode ? 'block' : 'lg:hidden'} fixed inset-x-3 z-50 pointer-events-none`}
      style={{ bottom: 'max(10px, env(safe-area-inset-bottom, 0px))' }}
    >
      <div className="sp-spatial-dock pointer-events-auto flex items-center justify-between h-[64px] px-1.5 max-w-[440px] mx-auto rounded-2xl">
        {MOBILE_TABS.map(item => {
          const active =
            location.pathname === item.path ||
            (location.pathname === '/' && item.path === '/dashboard')
          return (
            <button
              key={item.path}
              type="button"
              onClick={() => {
                sound.playPop()
                navigate(item.path)
              }}
              aria-current={active ? 'page' : undefined}
              className={`relative flex-1 flex flex-col items-center justify-center gap-0.5 h-12 mx-0.5 rounded-xl transition-all active:scale-95 ${
                active
                  ? 'text-[var(--primary)] bg-[var(--primary-bg)] font-semibold shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_4px_14px_-6px_var(--primary-glow)]'
                  : 'text-[var(--on-surface-dim)] hover:text-[var(--on-surface)]'
              }`}
            >
              {active && (
                <span className="absolute top-0.5 w-5 h-0.5 rounded-full bg-[var(--primary)]" />
              )}
              <span className="material-symbols-outlined text-[22px] leading-none">{item.icon}</span>
              <span className="text-[10px] leading-tight tracking-wide truncate max-w-[64px]">
                {item.label}
              </span>
            </button>
          )
        })}
      </div>
    </nav>
  )
}
