import { Inbox } from 'lucide-react'

export default function EmptyState({
  icon: Icon = Inbox,
  title = 'No data to display',
  description = 'Try adjusting the current filters.',
  action,
  className = '',
}) {
  return (
    <div
      className={`flex min-h-[160px] flex-col items-center justify-center rounded-control border border-line bg-elevated/40 px-6 py-8 text-center ${className}`}
    >
      <div className="flex h-9 w-9 items-center justify-center rounded-control border border-line bg-surface text-muted">
        <Icon size={17} aria-hidden="true" />
      </div>
      <h3 className="mt-3 text-sm font-semibold text-ink">{title}</h3>
      <p className="mt-1 max-w-sm text-xs leading-5 text-muted">{description}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  )
}
