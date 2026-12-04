import { useId } from 'react'

interface BrandLogoProps {
  size?: number
  showWordmark?: boolean
  subtitle?: string
  compact?: boolean
  className?: string
}

export default function BrandLogo({
  size = 34,
  showWordmark = true,
  subtitle,
  compact = false,
  className = '',
}: BrandLogoProps) {
  const uid = useId().replace(/:/g, '')
  const bgId = `sp-tm-bg-${uid}`
  const goldId = `sp-tm-gold-${uid}`
  const sandId = `sp-tm-sand-${uid}`

  return (
    <div className={`inline-flex items-center gap-2.5 select-none group ${className}`}>
      <div
        className="relative shrink-0 rounded-xl overflow-hidden shadow-[0_6px_18px_-6px_var(--primary-glow)] ring-1 ring-white/15 transition-transform duration-200 group-hover:scale-[1.04]"
        style={{ width: size, height: size }}
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 128 128"
          fill="none"
          width={size}
          height={size}
          aria-hidden="true"
        >
          <defs>
            <radialGradient id={bgId} cx="50%" cy="50%" r="62%">
              <stop offset="0%" stopColor="#192820" />
              <stop offset="60%" stopColor="#0D1411" />
              <stop offset="100%" stopColor="#070A09" />
            </radialGradient>
            <linearGradient id={goldId} x1="28" y1="16" x2="100" y2="112" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FEF08A" />
              <stop offset="50%" stopColor="#EAB308" />
              <stop offset="100%" stopColor="#B45309" />
            </linearGradient>
            <linearGradient id={sandId} x1="64" y1="30" x2="64" y2="98" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#EF4444" />
              <stop offset="50%" stopColor="#FACC15" />
              <stop offset="100%" stopColor="#22C55E" />
            </linearGradient>
          </defs>
          <rect width="128" height="128" rx="28" fill={`url(#${bgId})`} />
          {/* Multiverse countdown outer arc */}
          <circle cx="64" cy="64" r="50" stroke="#22C55E" strokeOpacity="0.22" strokeWidth="2.5" />
          <path d="M64 14 A50 50 0 1 1 20.7 39" stroke={`url(#${sandId})`} strokeWidth="3.5" strokeLinecap="round" />

          {/* Architectural Golden Hourglass Frame */}
          <rect x="38" y="24" width="52" height="6" rx="3" fill={`url(#${goldId})`} />
          <rect x="38" y="98" width="52" height="6" rx="3" fill={`url(#${goldId})`} />
          <path
            d="M44 30 H84 C84 48, 70 57, 67 64 C70 71, 84 80, 84 98 H44 C44 80, 58 71, 61 64 C58 57, 44 48, 44 30 Z"
            fill="#0B1310"
            stroke={`url(#${goldId})`}
            strokeWidth="3"
            strokeLinejoin="round"
          />

          {/* Top running-out crimson sand -> falling golden stream -> bottom emerald mastery */}
          <path d="M51 39 H77 C75 49, 68 54, 64 59 C60 54, 53 49, 51 39 Z" fill="#EF4444" fillOpacity="0.9" />
          <line x1="64" y1="59" x2="64" y2="85" stroke="#FEF08A" strokeWidth="2.4" strokeDasharray="3 2.5" strokeLinecap="round" />
          <path d="M49 94 C53 84, 59 80, 64 78 C69 80, 75 84, 79 94 Z" fill="#22C55E" />
          <circle cx="64" cy="64" r="3" fill="#FEF08A" className="sp-logo-node" />
        </svg>
      </div>

      {showWordmark && (
        <div className="flex flex-col min-w-0">
          <div className="flex items-center gap-1.5 leading-none">
            <span
              className={`font-display font-bold tracking-tight text-[var(--on-surface)] ${
                compact ? 'text-sm' : 'text-[15px]'
              }`}
            >
              Smart<span className="text-[var(--primary)]">Prep</span>
            </span>
          </div>
          {subtitle && (
            <span className="text-[11px] text-[var(--on-surface-dim)] leading-tight truncate font-medium mt-0.5">
              {subtitle}
            </span>
          )}
        </div>
      )}
    </div>
  )
}
