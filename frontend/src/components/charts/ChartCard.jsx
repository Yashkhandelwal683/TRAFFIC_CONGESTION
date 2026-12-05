import { ChevronDown, Info } from 'lucide-react'
import Card, { CardHeader } from '../common/Card'

export default function ChartCard({
  title,
  subtitle,
  action,
  children,
  className = '',
  bodyClassName = '',
  interpretation,
  context,
  footer,
}) {
  const hasNotes = Boolean(interpretation || context)
  return (
    <Card className={`flex flex-col ${className}`}>
      <div className="px-5 pb-2 pt-5">
        <CardHeader title={title} subtitle={subtitle} action={action} />
      </div>
      <div className={`flex-1 px-3 pb-4 pt-2 ${bodyClassName}`}>{children}</div>

      {hasNotes ? (
        <details className="group/notes border-t border-line px-5 py-3">
          <summary className="flex cursor-pointer select-none items-center gap-2 text-xs font-medium text-muted transition-colors hover:text-ink">
            <Info size={13} aria-hidden="true" />
            Chart notes
            <ChevronDown
              size={13}
              aria-hidden="true"
              className="ml-auto transition-transform group-open/notes:rotate-180"
            />
          </summary>
          <div className="mt-3 space-y-2 text-xs leading-5 text-muted">
            {interpretation ? <p>{interpretation}</p> : null}
            {context ? <p className="text-muted/80">{context}</p> : null}
          </div>
        </details>
      ) : null}

      {footer ? <div className="border-t border-line px-5 py-2.5">{footer}</div> : null}
    </Card>
  )
}
