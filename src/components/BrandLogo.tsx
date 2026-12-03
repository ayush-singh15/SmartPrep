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
  return (
    <div className={`inline-flex items-center gap-2.5 select-none group ${className}`}>
      <div
        className="relative shrink-0 rounded-xl overflow-hidden shadow-[0_6px_18px_-6px_rgba(16,185,129,0.45)] ring-1 ring-white/10 transition-transform duration-200 group-hover:scale-[1.04]"
        style={{ width: size, height: size }}
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 64 64"
          fill="none"
          width={size}
          height={size}
          aria-hidden="true"
        >
          <rect width="64" height="64" rx="14" fill="#0B1117" />
          <defs>
            <linearGradient id="sp-brand-grad" x1="12" y1="50" x2="48" y2="16" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#10B981" />
              <stop offset="55%" stopColor="#06B6D4" />
              <stop offset="100%" stopColor="#22D3EE" />
            </linearGradient>
          </defs>
          <path
            d="M14 49L26 37L19 30L27 22"
            stroke="#10B981"
            strokeWidth="5"
            strokeLinecap="square"
            strokeLinejoin="miter"
          />
          <path
            d="M25 46L34 37L29 32L43 18"
            stroke="url(#sp-brand-grad)"
            strokeWidth="5"
            strokeLinecap="square"
            strokeLinejoin="miter"
          />
          <path
            d="M35 18H43V26"
            stroke="#06B6D4"
            strokeWidth="5"
            strokeLinecap="square"
            strokeLinejoin="miter"
          />
          <path
            d="M31 49L43 37L38 32"
            stroke="#10B981"
            strokeWidth="5"
            strokeLinecap="square"
            strokeLinejoin="miter"
            opacity="0.9"
          />
          <circle cx="49" cy="14" r="5" fill="#F59E0B" className="sp-logo-node" />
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
