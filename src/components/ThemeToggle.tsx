import { useApp } from '../hooks/AppContext'
import { runPortalViewTransition } from '../utils/viewTransition'
import { sound } from '../utils/sound'

export default function ThemeToggle() {
  const { theme, toggleTheme } = useApp()

  return (
    <button
      type="button"
      onClick={(e) => {
        sound.playPop()
        runPortalViewTransition(() => toggleTheme(), e)
      }}
      title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
      className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg shrink-0 bg-[var(--surface-mid)] border border-[var(--border)] hover:border-[var(--border-bright)] flex items-center justify-center cursor-pointer text-[var(--on-surface-dim)] transition-colors active:scale-95"
    >
      <span className="material-symbols-outlined text-[17px] sm:text-[18px]">
        {theme === 'dark' ? 'light_mode' : 'dark_mode'}
      </span>
    </button>
  )
}
