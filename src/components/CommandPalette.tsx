import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useApp } from '../hooks/AppContext'
import { HERO_THEMES } from '../data/heroThemes'
import { sound } from '../utils/sound'

interface CommandPaletteProps {
  open: boolean
  onClose: () => void
}

interface CommandItem {
  id: string
  label: string
  hint: string
  icon: string
  group: 'Navigate' | 'Actions'
  run: () => void
}

export default function CommandPalette({ open, onClose }: CommandPaletteProps) {
  const navigate = useNavigate()
  const { toggleTheme, theme, setHeroTheme, fxEnabled, toggleFx, logout } = useApp()
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)

  const commands = useMemo<CommandItem[]>(
    () => [
      { id: 'nav-dashboard', label: 'My Week Dashboard', hint: 'Overview, streak & next step', icon: 'space_dashboard', group: 'Navigate', run: () => navigate('/dashboard') },
      { id: 'nav-roadmap', label: 'Career Roadmap', hint: 'Prerequisite stages & topics', icon: 'route', group: 'Navigate', run: () => navigate('/roadmap') },
      { id: 'nav-practice', label: 'Practice Queue & Code Runner', hint: 'Solve, explain & review', icon: 'code', group: 'Navigate', run: () => navigate('/practice') },
      { id: 'nav-goals', label: 'Career Targets', hint: 'Switch or explore tracks', icon: 'flag', group: 'Navigate', run: () => navigate('/goals') },
      { id: 'nav-assistant', label: 'Study Guide Assistant', hint: 'Ask SmartPrep AI', icon: 'auto_awesome', group: 'Navigate', run: () => navigate('/assistant') },
      { id: 'nav-leaderboard', label: 'Leaderboard', hint: 'XP & consistency standings', icon: 'leaderboard', group: 'Navigate', run: () => navigate('/leaderboard') },
      { id: 'nav-profile', label: 'Profile & Settings', hint: 'Student details & preferences', icon: 'person', group: 'Navigate', run: () => navigate('/profile') },
      { id: 'nav-home', label: 'SmartPrep Overview', hint: 'Landing page', icon: 'home', group: 'Navigate', run: () => navigate('/') },
      {
        id: 'act-theme',
        label: theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode',
        hint: 'Toggle color theme',
        icon: theme === 'dark' ? 'light_mode' : 'dark_mode',
        group: 'Actions',
        run: () => toggleTheme(),
      },
      {
        id: 'act-fx',
        label: fxEnabled ? 'Disable Interactive Hero FX' : 'Enable Interactive Hero FX',
        hint: 'Toggle web-shooting cursor & click effects',
        icon: 'auto_fix_high',
        group: 'Actions',
        run: () => toggleFx(),
      },
      ...HERO_THEMES.map(h => ({
        id: `theme-${h.id}`,
        label: `Theme: ${h.name} (${h.realm})`,
        hint: h.fxLabel,
        icon: h.icon,
        group: 'Actions' as const,
        run: () => setHeroTheme(h.id),
      })),
      {
        id: 'act-signout',
        label: 'Sign Out',
        hint: 'Switch student account',
        icon: 'logout',
        group: 'Actions',
        run: () => {
          logout()
          navigate('/login', { replace: true })
        },
      },
    ],
    [navigate, theme, toggleTheme, setHeroTheme, fxEnabled, toggleFx, logout]
  )

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return commands
    return commands.filter(
      c => c.label.toLowerCase().includes(q) || c.hint.toLowerCase().includes(q) || c.group.toLowerCase().includes(q)
    )
  }, [commands, query])

  useEffect(() => {
    if (!open) return
    setQuery('')
    setActiveIndex(0)
    const t = setTimeout(() => inputRef.current?.focus(), 10)
    return () => clearTimeout(t)
  }, [open])

  useEffect(() => {
    if (!open) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onClose()
      } else if (e.key === 'ArrowDown') {
        e.preventDefault()
        setActiveIndex(i => (filtered.length ? (i + 1) % filtered.length : 0))
      } else if (e.key === 'ArrowUp') {
        e.preventDefault()
        setActiveIndex(i => (filtered.length ? (i - 1 + filtered.length) % filtered.length : 0))
      } else if (e.key === 'Enter' && filtered[activeIndex]) {
        e.preventDefault()
        sound.playPop()
        filtered[activeIndex].run()
        onClose()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, filtered, activeIndex, onClose])

  if (!open) return null

  return (
    <div
      className="sp-cmdk-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Quick command palette"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="sp-cmdk-panel">
        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-[var(--border)]">
          <span className="material-symbols-outlined text-[var(--primary)] text-[20px]">search</span>
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setActiveIndex(0)
            }}
            placeholder="Jump to a page or run an action..."
            className="flex-1 bg-transparent text-sm text-[var(--on-surface)] placeholder:text-[var(--on-surface-dim)] focus:outline-none"
          />
          <kbd className="sp-cmdk-kbd">ESC</kbd>
        </div>

        <div className="max-h-80 overflow-y-auto p-2 flex flex-col gap-0.5">
          {filtered.length === 0 ? (
            <div className="py-8 text-center text-xs text-[var(--on-surface-dim)]">
              No matching commands for “{query}”.
            </div>
          ) : (
            filtered.map((item, idx) => {
              const selected = idx === activeIndex
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => {
                    sound.playPop()
                    item.run()
                    onClose()
                  }}
                  className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg text-left transition-colors ${
                    selected
                      ? 'bg-[var(--primary-bg)] text-[var(--on-surface)]'
                      : 'text-[var(--on-surface-dim)] hover:bg-[var(--surface-mid)]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`material-symbols-outlined text-[19px] ${
                        selected ? 'text-[var(--primary)]' : 'text-[var(--on-surface-dim)]'
                      }`}
                    >
                      {item.icon}
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-[var(--on-surface)] truncate">{item.label}</div>
                      <div className="text-[11px] text-[var(--on-surface-dim)] truncate">{item.hint}</div>
                    </div>
                  </div>
                  <span className="mono text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-[var(--surface-mid)] text-[var(--on-surface-dim)] shrink-0">
                    {item.group}
                  </span>
                </button>
              )
            })
          )}
        </div>

        <div className="flex items-center justify-between px-4 py-2 border-t border-[var(--border)] bg-[var(--surface)]/50 text-[11px] text-[var(--on-surface-dim)] mono">
          <span>↑↓ navigate · ↵ select</span>
          <span>SmartPrep Command</span>
        </div>
      </div>
    </div>
  )
}
