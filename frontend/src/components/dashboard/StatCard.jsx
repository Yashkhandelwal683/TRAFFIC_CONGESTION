import Card from '../common/Card'

const TONES = {
  blue: 'bg-blue-50 text-blue-600 dark:bg-blue-500/10 dark:text-blue-400',
  emerald: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400',
  amber: 'bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-400',
  rose: 'bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-400',
  slate: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
}

export default function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = 'blue',
  footer,
  className = '',
}) {
  return (
    <Card className={`p-4 sm:p-5 ${className}`}>
      <div className="flex items-start justify-between gap-3">
        <p className="eyebrow pt-1">{label}</p>
        {Icon ? (
          <span
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-control ${TONES[tone] ?? TONES.blue}`}
          >
            <Icon size={16} aria-hidden="true" />
          </span>
        ) : null}
      </div>
      <div className="metric-value mt-3 text-[1.75rem] leading-none">{value}</div>
      {hint ? <p className="mt-2 text-xs leading-5 text-muted">{hint}</p> : null}
      {footer ? <div className="mt-3">{footer}</div> : null}
    </Card>
  )
}
