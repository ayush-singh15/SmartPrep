import { useLocation, useNavigate } from 'react-router-dom'
import { NAV_ITEMS } from '../data/navItems'
import { useApp } from '../hooks/AppContext'
import ProgressBar from './ProgressBar'
import { sound } from '../utils/sound'
import { isAdminUser } from '../utils/admin'

// Desktop navigation sidebar (>= 1024px)
export default function Sidebar() {
  const location = useLocation()
  const navigate = useNavigate()
  const { progress, profile, user, logout, auth, setViewMode } = useApp()
  const displayName = user?.name || auth?.name || profile?.name || 'Student'
  const canAccessAdmin = isAdminUser(user)
  const items = [...NAV_ITEMS.filter((item) => item.path !== '/admin' || canAccessAdmin), { path: '/profile', icon: 'settings', label: 'Profile' }]

  return (
    <aside
      id="sp-app-sidebar"
      className="hidden lg:flex fixed top-16 bottom-0 left-0 w-60 z-40 flex-col justify-between bg-[var(--surface-low)] border-r border-[var(--border)] p-4 shadow-sm"
    >
      <div className="flex flex-col gap-1.5">
        <div className="text-[11px] text-[var(--on-surface-dim)] font-medium px-2.5 py-1">
          Workspace
        </div>
        {items.map(item => {
          const active = location.pathname === item.path ||
            (location.pathname === '/' && item.path === '/dashboard')
          return (
            <button
              key={item.path}
              onClick={() => {
                sound.playPop()
                navigate(item.path)
              }}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-left text-[13px] font-medium transition-all ${
                active
                  ? 'border-l-2 border-[var(--primary)] bg-white/[0.06] text-[var(--on-surface)] font-semibold'
                  : 'text-[var(--on-surface-dim)] hover:text-[var(--on-surface)] hover:bg-white/[0.04]'
              }`}
            >
              <span className="material-symbols-outlined text-[19px]">{item.icon}</span>
              <span>{item.label}</span>
            </button>
          )
        })}
      </div>

      <div className="flex flex-col gap-2">
        <div className="bg-[var(--surface-mid)] border border-[var(--border)] rounded-xl p-3.5">
          <div className="flex items-center justify-between text-xs text-[var(--on-surface-dim)] mb-2">
            <span className="font-medium">Roadmap progress</span>
            <span className="text-[var(--primary)] font-semibold font-mono">{progress?.overallPercent || 0}%</span>
          </div>
          <ProgressBar value={progress?.overallPercent || 0} />
          <div className="text-[11px] text-[var(--on-surface-dim)] mt-2.5 flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--primary)]" />
            <span>On track</span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            sound.playPop()
            setViewMode('mobile')
          }}
          className="flex items-center justify-center gap-2 w-full py-2 px-3 rounded-lg border border-[var(--border)] bg-[var(--surface-mid)]/65 hover:border-[var(--border-bright)] text-xs font-semibold text-[var(--on-surface)] transition-all active:scale-95"
        >
          <span className="material-symbols-outlined text-[16px] text-[var(--primary)]">smartphone</span>
          <span>Smartphone Edition</span>
        </button>

        <div className="flex items-center gap-2.5 rounded-lg border border-[var(--border)] p-2.5">
          <div className="w-8 h-8 shrink-0 rounded-full bg-[var(--primary-gradient)] flex items-center justify-center text-white font-bold text-xs">
            {displayName[0].toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold text-[var(--on-surface)] truncate">{displayName}</div>
            <div className="mono text-[10px] text-[var(--primary)] truncate font-semibold">
              {auth?.username ? `@${auth.username}` : (user?.username ? `@${user.username}` : (profile?.username ? `@${profile.username}` : 'student'))}
            </div>
          </div>
          <button
            id="sidebar-signout-btn"
            title="Sign out"
            onClick={() => {
              sound.playPop()
              logout()
              navigate('/login', { replace: true })
            }}
            className="w-8 h-8 shrink-0 rounded-md flex items-center justify-center text-[var(--on-surface-dim)] hover:text-[var(--error)] hover:bg-[var(--error-bg)] transition-colors"
          >
            <span className="material-symbols-outlined text-[18px]">logout</span>
          </button>
        </div>
      </div>
    </aside>
  )
}


