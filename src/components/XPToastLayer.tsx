import { useEffect, useState } from 'react'

interface XpToastItem {
  id: string
  amount: number
  label: string
}

export default function XPToastLayer() {
  const [toasts, setToasts] = useState<XpToastItem[]>([])

  useEffect(() => {
    const onXp = (e: Event) => {
      const detail = (e as CustomEvent<XpToastItem>).detail
      if (!detail) return
      setToasts((prev) => [...prev.slice(-3), detail])
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== detail.id))
      }, 2800)
    }
    window.addEventListener('smartprep:xp', onXp)
    return () => window.removeEventListener('smartprep:xp', onXp)
  }, [])

  if (toasts.length === 0) return null

  return (
    <div
      aria-live="polite"
      className="fixed top-20 right-4 z-[140] flex flex-col items-end gap-2 pointer-events-none"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className="sp-xp-toast inline-flex items-center gap-2 px-3.5 py-2 rounded-full border border-[var(--border-bright)] bg-[var(--surface-low)]/95 shadow-lg"
        >
          <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-[var(--primary)] text-white">
            <span className="material-symbols-outlined text-[15px]">bolt</span>
          </span>
          <span className="mono text-xs font-extrabold text-[var(--primary)]">+{t.amount} XP</span>
          <span className="text-xs font-medium text-[var(--on-surface)]">{t.label}</span>
        </div>
      ))}
    </div>
  )
}
