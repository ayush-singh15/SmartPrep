import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useApp } from '../hooks/AppContext'
import { HERO_THEMES } from '../data/heroThemes'
import { sound } from '../utils/sound'

export default function HeroThemePicker() {
  const { heroTheme, setHeroTheme, fxEnabled, toggleFx } = useApp()
  const [open, setOpen] = useState(false)
  const triggerRef = useRef<HTMLDivElement | null>(null)
  const sheetRef = useRef<HTMLDivElement | null>(null)
  const current = HERO_THEMES.find((t) => t.id === heroTheme) || HERO_THEMES[0]

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node
      if (triggerRef.current?.contains(target) || sheetRef.current?.contains(target)) return
      setOpen(false)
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

  const menuContent = (
    <>
      <div
        className="fixed inset-0 z-[110] bg-black/50 backdrop-blur-xs sm:bg-transparent sm:backdrop-blur-none"
        onClick={() => setOpen(false)}
        aria-hidden="true"
      />
      <div
        ref={sheetRef}
        role="menu"
        className="sp-fadein sp-spatial-sheet fixed inset-x-3 bottom-4 sm:inset-x-auto sm:bottom-auto sm:top-[70px] sm:right-6 sm:w-80 rounded-2xl border border-[var(--border-bright)] shadow-2xl p-3 z-[120]"
        style={{ paddingBottom: 'max(0.85rem, env(safe-area-inset-bottom, 0px))' }}
      >
        <div className="sm:hidden w-10 h-1 rounded-full bg-[var(--on-surface-dim)]/30 mx-auto mb-2.5" />

        <div className="flex items-center justify-between px-2 py-1.5 mb-2 border-b border-[var(--border)]">
          <div>
            <div className="text-xs font-bold text-[var(--on-surface)] font-display">
              Multiverse Themes
            </div>
            <div className="text-[11px] text-[var(--on-surface-dim)]">
              Adaptive spatial glass & tap FX
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                sound.playPop()
                toggleFx()
              }}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold border transition-colors ${
                fxEnabled
                  ? 'border-[var(--border-bright)] bg-[var(--primary-bg)] text-[var(--primary)]'
                  : 'border-[var(--border)] bg-[var(--surface-mid)] text-[var(--on-surface-dim)]'
              }`}
              title="Toggle interactive cursor & tap effects"
            >
              FX {fxEnabled ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="sm:hidden w-7 h-7 rounded-lg flex items-center justify-center text-[var(--on-surface-dim)]"
              aria-label="Close theme picker"
            >
              <span className="material-symbols-outlined text-[18px]">close</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-1.5 max-h-[60dvh] sm:max-h-[380px] overflow-y-auto overscroll-contain pr-0.5">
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
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-all active:scale-[0.98] ${
                  active
                    ? 'bg-[var(--primary-bg)] border border-[var(--border-bright)]'
                    : 'border border-transparent hover:bg-[var(--surface-mid)]/75'
                }`}
              >
                <span
                  className="w-8 h-8 rounded-lg shrink-0 flex items-center justify-center text-white shadow-sm"
                  style={{
                    background: `linear-gradient(135deg, ${item.primary}, ${item.accent})`,
                  }}
                >
                  <span className="material-symbols-outlined text-[17px]">{item.icon}</span>
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm sm:text-xs font-semibold text-[var(--on-surface)] leading-tight">
                    {item.name}
                  </span>
                  <span className="block text-[11px] sm:text-[10px] text-[var(--on-surface-dim)] truncate mt-0.5">
                    {item.realm} · {item.fxLabel}
                  </span>
                </span>
                {active && (
                  <span className="material-symbols-outlined text-[18px] text-[var(--primary)]">
                    check_circle
                  </span>
                )}
              </button>
            )
          })}
        </div>
      </div>
    </>
  )

  return (
    <div className="relative" ref={triggerRef}>
      <button
        type="button"
        onClick={() => {
          sound.playPop()
          setOpen((o) => !o)
        }}
        title={`Theme: ${current.name} (${current.realm})`}
        aria-haspopup="menu"
        aria-expanded={open}
        className="inline-flex items-center gap-1.5 h-9 px-2.5 rounded-lg border border-[var(--border)] bg-[var(--surface-mid)]/80 hover:border-[var(--border-bright)] text-xs font-semibold text-[var(--on-surface)] transition-all active:scale-95"
      >
        <span
          className="w-2.5 h-2.5 rounded-full shrink-0"
          style={{
            background: `linear-gradient(135deg, ${current.primary}, ${current.accent})`,
            boxShadow: `0 0 8px ${current.glow}`,
          }}
        />
        <span className="hidden sm:inline max-w-[84px] truncate">{current.name}</span>
        <span className="material-symbols-outlined text-[16px] text-[var(--on-surface-dim)]">
          palette
        </span>
      </button>

      {open && typeof document !== 'undefined' && createPortal(menuContent, document.body)}
    </div>
  )
}
