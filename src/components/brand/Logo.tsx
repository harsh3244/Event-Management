import { cn } from '@/lib/utils'

export function OpenVenueLogo({
  className,
  showTagline = false,
}: {
  className?: string
  showTagline?: boolean
}) {
  return (
    <div className={cn('inline-flex items-center gap-2.5', className)}>
      <svg
        width="36"
        height="36"
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="ovBrandGrad" x1="8" y1="8" x2="56" y2="56" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#1D4ED8" />
            <stop offset="55%" stopColor="#2563EB" />
            <stop offset="100%" stopColor="#06B6D4" />
          </linearGradient>
        </defs>
        <rect width="64" height="64" rx="16" fill="url(#ovBrandGrad)" />
        {/* Open architectural portal / venue arch ("O") */}
        <path
          d="M17 44V29C17 20.7157 23.7157 14 32 14C40.2843 14 47 20.7157 47 29V44"
          stroke="#FFFFFF"
          strokeWidth="4.5"
          strokeLinecap="round"
        />
        {/* Inner V-tick / check-in chevron */}
        <path
          d="M24 31L32 42L40 31"
          stroke="#FFFFFF"
          strokeWidth="4.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Top live event beacon dot */}
        <circle cx="32" cy="23" r="3" fill="#38BDF8" />
      </svg>
      <div className="leading-tight">
        <span className="block text-base font-extrabold tracking-tight text-foreground">
          Open<span className="text-primary">Venue</span>
        </span>
        {showTagline && (
          <span className="block text-[11px] font-medium text-muted-foreground">
            One platform. Every event.
          </span>
        )}
      </div>
    </div>
  )
}
