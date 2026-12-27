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
        width="34"
        height="34"
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0"
        aria-hidden="true"
      >
        <rect width="64" height="64" rx="16" className="fill-slate-900 dark:fill-slate-800" />
        <path
          d="M32 12C22.611 12 15 19.611 15 29C15 41.25 32 54 32 54C32 54 49 41.25 49 29C49 19.611 41.389 12 32 12Z"
          className="fill-primary"
        />
        <circle cx="32" cy="29" r="8" fill="#FFFFFF" />
        <circle cx="32" cy="29" r="3.5" className="fill-slate-900" />
      </svg>
      <div className="leading-tight">
        <span className="block text-base font-bold tracking-tight text-foreground">OpenVenue</span>
        {showTagline && (
          <span className="block text-[11px] font-medium text-muted-foreground">
            One platform. Every event.
          </span>
        )}
      </div>
    </div>
  )
}
