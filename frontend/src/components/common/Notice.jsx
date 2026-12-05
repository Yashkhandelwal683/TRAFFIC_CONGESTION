import { AlertTriangle, CheckCircle2, Info, XCircle } from 'lucide-react'

const TONES = {
  info: {
    wrap: 'border-blue-200 bg-blue-50/70 text-blue-900 dark:border-blue-500/25 dark:bg-blue-500/10 dark:text-blue-100',
    icon: 'text-blue-600 dark:text-blue-300',
  },
  success: {
    wrap: 'border-emerald-200 bg-emerald-50/70 text-emerald-900 dark:border-emerald-500/25 dark:bg-emerald-500/10 dark:text-emerald-100',
    icon: 'text-emerald-600 dark:text-emerald-300',
  },
  warning: {
    wrap: 'border-amber-200 bg-amber-50/70 text-amber-900 dark:border-amber-500/25 dark:bg-amber-500/10 dark:text-amber-100',
    icon: 'text-amber-600 dark:text-amber-300',
  },
  danger: {
    wrap: 'border-rose-200 bg-rose-50/70 text-rose-900 dark:border-rose-500/25 dark:bg-rose-500/10 dark:text-rose-100',
    icon: 'text-rose-600 dark:text-rose-300',
  },
  neutral: {
    wrap: 'border-line bg-elevated text-ink',
    icon: 'text-muted',
  },
}

const ICONS = {
  info: Info,
  success: CheckCircle2,
  warning: AlertTriangle,
  danger: XCircle,
  neutral: Info,
}

export default function Notice({
  tone = 'neutral',
  title,
  children,
  action,
  className = '',
}) {
  const styles = TONES[tone] ?? TONES.neutral
  const Icon = ICONS[tone] ?? Info

  return (
    <div className={`rounded-control border px-3.5 py-3 ${styles.wrap} ${className}`}>
      <div className="flex items-start gap-2.5">
        <Icon size={16} aria-hidden="true" className={`mt-0.5 shrink-0 ${styles.icon}`} />
        <div className="min-w-0 flex-1 text-xs leading-5">
          {title ? <p className="font-semibold">{title}</p> : null}
          {children ? <div className={title ? 'mt-0.5 opacity-90' : 'opacity-90'}>{children}</div> : null}
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </div>
    </div>
  )
}
