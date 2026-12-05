import { ChevronDown, Lightbulb } from 'lucide-react'

import Card from '../common/Card'

const TONES = {
  blue: 'text-blue-600 dark:text-blue-400',
  emerald: 'text-emerald-600 dark:text-emerald-400',
  amber: 'text-amber-600 dark:text-amber-400',
  rose: 'text-rose-600 dark:text-rose-400',
  slate: 'text-slate-500 dark:text-slate-400',
}

export default function InsightSection({
  insights,
  title = 'Operational signals',
  subtitle,
  className = '',
}) {
  if (!insights || insights.length === 0) return null

  return (
    <Card className={`p-5 ${className}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 section-title">
            <Lightbulb size={15} aria-hidden="true" className="text-amber-500" />
            {title}
          </h2>
          <p className="mt-1 text-xs leading-5 text-muted">
            {subtitle ?? 'Computed from the same real API responses that power this page.'}
          </p>
        </div>
        <span className="rounded-full border border-line px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
          Data-derived
        </span>
      </div>

      <div className="mt-4 grid gap-px overflow-hidden rounded-control border border-line bg-line md:grid-cols-2">
        {insights.map((insight) => {
          const Icon = insight.icon ?? Lightbulb
          return (
            <article key={insight.id} className="bg-surface p-4">
              <div className="flex items-start gap-2.5">
                <Icon
                  size={15}
                  aria-hidden="true"
                  className={`mt-0.5 shrink-0 ${TONES[insight.tone] ?? TONES.slate}`}
                />
                <div className="min-w-0 flex-1">
                  <h3 className="text-xs font-semibold leading-5 text-ink">{insight.heading}</h3>
                  <p className="mt-1 text-lg font-semibold tracking-[-0.02em] text-ink tabular-nums">
                    {insight.value}
                  </p>
                  <p className="mt-1 text-[11px] leading-4 text-muted">{insight.subset}</p>

                  {insight.explanation || insight.limitation ? (
                    <details className="group/insight mt-2">
                      <summary className="flex w-fit cursor-pointer select-none items-center gap-1 text-[11px] font-medium text-accent">
                        Evidence
                        <ChevronDown
                          size={11}
                          aria-hidden="true"
                          className="transition-transform group-open/insight:rotate-180"
                        />
                      </summary>
                      <div className="mt-1.5 space-y-1.5 text-[11px] leading-4 text-muted">
                        {insight.explanation ? <p>{insight.explanation}</p> : null}
                        {insight.limitation ? (
                          <p className="text-muted/80">Limitation: {insight.limitation}</p>
                        ) : null}
                      </div>
                    </details>
                  ) : null}
                </div>
              </div>
            </article>
          )
        })}
      </div>
    </Card>
  )
}
