import { useEffect, useRef, useState } from 'react'
import { useApp } from '../hooks/AppContext'
import { HERO_THEMES } from '../data/heroThemes'
import { sound } from '../utils/sound'

export default function HeroThemePicker() {
  const { heroTheme, setHeroTheme, fxEnabled, toggleFx } = useApp()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement | null>(null)
  const current = HERO_THEMES.find((t) => t.id === heroTheme) || HERO_THEMES[0]

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => {
          sound.playPop()
          setOpen((o) => !o)
        }}
        title={`Theme: ${current.name} (${current.realm})`}
        aria-haspopup="menu"
        aria-expanded={open}
        className="inline-flex items-center gap-1.5 h-9 px-2.5 rounded-lg border border-[var(--border)] bg-[var(--surface-mid)] hover:border-[var(--border-bright)] text-xs font-semibold text-[var(--on-surface)] transition-all"
      >
        <span
          className="w-2.5 h-2.5 rounded-full shrink-0"
          style={{
            background: `linear-gradient(135deg, ${current.primary}, ${current.accent})`,
            boxShadow: `0 0 8px ${current.glow}`,
          }}
        />
        <span className="hidden md:inline max-w-[84px] truncate">{current.name}</span>
        <span className="material-symbols-outlined text-[15px] text-[var(--on-surface-dim)]">
          palette
        </span>
      </button>

      {open && (
        <div
          role="menu"
          className="sp-fadein absolute right-0 mt-2 w-72 rounded-xl border border-[var(--border-bright)] bg-[var(--surface-low)] shadow-2xl p-2.5 z-50"
        >
          <div className="flex items-center justify-between px-2 py-1.5 mb-1.5 border-b border-[var(--border)]">
            <div>
              <div className="text-xs font-bold text-[var(--on-surface)] font-display">
                Multiverse Themes
              </div>
              <div className="text-[10px] text-[var(--on-surface-dim)]">
                Switch realm palette & click interaction
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                sound.playPop()
                toggleFx()
              }}
              className={`px-2 py-1 rounded-md text-[10px] font-mono font-bold border transition-colors ${
                fxEnabled
                  ? 'border-[var(--border-bright)] bg-[var(--primary-bg)] text-[var(--primary)]'
                  : 'border-[var(--border)] bg-[var(--surface-mid)] text-[var(--on-surface-dim)]'
              }`}
              title="Toggle interactive cursor & click effects"
            >
              FX {fxEnabled ? 'ON' : 'OFF'}
            </button>
          </div>

          <div className="grid grid-cols-1 gap-1 max-h-[320px] overflow-y-auto">
            {HERO_THEMES.map((item) => {
              const active = item.id === heroTheme
              return (
                <button
                  key={item.id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={active}
                  onClick={() => {
                    sound.playPop()
                    setHeroTheme(item.id)
                    setOpen(false)
                  }}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left transition-all ${
                    active
                      ? 'bg-[var(--primary-bg)] border border-[var(--border-bright)]'
                      : 'border border-transparent hover:bg-[var(--surface-mid)]'
                  }`}
                >
                  <span
                    className="w-7 h-7 rounded-lg shrink-0 flex items-center justify-center text-white shadow-sm"
                    style={{
                      background: `linear-gradient(135deg, ${item.primary}, ${item.accent})`,
                    }}
                  >
                    <span className="material-symbols-outlined text-[16px]">{item.icon}</span>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-xs font-semibold text-[var(--on-surface)] leading-tight">
                      {item.name}
                    </span>
                    <span className="block text-[10px] text-[var(--on-surface-dim)] truncate mt-0.5">
                      {item.realm} · {item.fxLabel}
                    </span>
                  </span>
                  {active && (
                    <span className="material-symbols-outlined text-[16px] text-[var(--primary)]">
                      check_circle
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}

