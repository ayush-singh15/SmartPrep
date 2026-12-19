// Zero-lag GPU Circular Portal Wipe using the native Browser View Transitions API
// Expands a circular clip-path from the exact button coordinates clicked by the user,
// falling back cleanly & instantaneously on browsers without startViewTransition or reduced-motion.

export function runPortalViewTransition(
  applyStateChange: () => void,
  origin?: { x?: number; y?: number } | MouseEvent | React.MouseEvent
): void {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    applyStateChange()
    return
  }

  const doc = document as Document & {
    startViewTransition?: (cb: () => void) => { ready: Promise<void>; finished: Promise<void> }
  }

  if (
    !doc.startViewTransition ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    applyStateChange()
    return
  }

  let x = window.innerWidth / 2
  let y = 32
  if (origin && 'clientX' in origin && typeof origin.clientX === 'number' && origin.clientX > 0) {
    x = origin.clientX
    y = origin.clientY
  } else if (origin && 'x' in origin && typeof origin.x === 'number') {
    x = origin.x
    y = origin.y ?? 32
  }

  const maxRadius = Math.hypot(
    Math.max(x, window.innerWidth - x),
    Math.max(y, window.innerHeight - y)
  )

  document.documentElement.classList.add('sp-portal-vt')
  const transition = doc.startViewTransition(() => {
    applyStateChange()
  })

  transition.ready
    .then(() => {
      document.documentElement.animate(
        {
          clipPath: [
            `circle(0px at ${x}px ${y}px)`,
            `circle(${Math.ceil(maxRadius)}px at ${x}px ${y}px)`,
          ],
        },
        {
          duration: 460,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
          pseudoElement: '::view-transition-new(root)',
        }
      )
    })
    .catch(() => {})

  transition.finished
    .finally(() => {
      document.documentElement.classList.remove('sp-portal-vt')
    })
}

export function emitXpToast(amount: number, label: string): void {
  if (typeof window === 'undefined') return
  window.dispatchEvent(
    new CustomEvent('smartprep:xp', {
      detail: { amount, label, id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}` },
    })
  )
}
