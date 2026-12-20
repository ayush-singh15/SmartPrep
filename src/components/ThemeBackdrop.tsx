import { useApp } from '../hooks/AppContext'

/**
 * GPU-accelerated, theme-reactive living liquid backdrop.
 * Gives every Avengers/DC theme its own flowing liquid aurora world behind
 * the Adaptive Spatial Glass UI. Respects prefers-reduced-motion.
 */
export default function ThemeBackdrop() {
  const { heroTheme, theme } = useApp()

  return (
    <div
      className={`sp-liquid-backdrop sp-liquid-${heroTheme} ${theme === 'light' ? 'is-light' : 'is-dark'}`}
      aria-hidden="true"
    >
      <div className="sp-liquid-blob sp-liquid-blob-1" />
      <div className="sp-liquid-blob sp-liquid-blob-2" />
      <div className="sp-liquid-blob sp-liquid-blob-3" />
      <div className="sp-liquid-sheen" />
    </div>
  )
}
