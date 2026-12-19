import { useApp } from '../hooks/AppContext'
import { CODE_AMBIENCE_TOKENS } from '../data/devMemes'

/**
 * GPU-accelerated, theme-reactive living liquid backdrop + subtle coding syntax ambience.
 * Gives every Avengers/DC theme its own flowing liquid aurora world & dev-oriented flair
 * behind the Adaptive Spatial Glass UI. Respects prefers-reduced-motion.
 */
export default function ThemeBackdrop() {
  const { heroTheme, theme, fxEnabled } = useApp()

  return (
    <div
      className={`sp-liquid-backdrop sp-liquid-${heroTheme} ${theme === 'light' ? 'is-light' : 'is-dark'}`}
      aria-hidden="true"
    >
      <div className="sp-liquid-blob sp-liquid-blob-1" />
      <div className="sp-liquid-blob sp-liquid-blob-2" />
      <div className="sp-liquid-blob sp-liquid-blob-3" />
      {fxEnabled && (
        <div className="sp-code-ambience hidden sm:block">
          {CODE_AMBIENCE_TOKENS.map((token) => (
            <span
              key={token.text}
              className="sp-code-token mono"
              style={{
                top: token.top,
                left: token.left,
                animationDelay: token.delay,
              }}
            >
              {token.text}
            </span>
          ))}
        </div>
      )}
      <div className="sp-liquid-sheen" />
    </div>
  )
}
