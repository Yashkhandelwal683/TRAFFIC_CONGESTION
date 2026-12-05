import { useState } from 'react'
import { BookOpen, Calculator, Lightbulb, TrendingUp } from 'lucide-react'

import Card from '../common/Card'

const TONES = {
  blue: 'bg-blue-50 text-blue-600 dark:bg-blue-500/10 dark:text-blue-400',
  emerald: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400',
  amber: 'bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-400',
  rose: 'bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-400',
  slate: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
}

/**
 * KPI card with full context: value + unit, definition, why it matters,
 * how it is calculated, and an optional comparison. Cheaper details are
 * always visible; the three-layer explanation lives in a disclosure.
 */
export default function RichKpiCard({ label, value, unit, definition, why, how, comparison, icon: Icon, tone = 'blue' }) {
  const [open, setOpen] = useState(false)
  const hasDetails = Boolean(definition || why || how)

  return (
    <Card className="flex flex-col p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">{
            label
          }</p>
          <div className="mt-2 flex flex-wrap items-baseline gap-1.5">
            <span className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white tabular-nums">
              {value}
            </span>
            {unit ? (
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">{unit}</span>
            ) : null}
          </div>
        </div>
        {Icon ? (
          <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${TONES[tone] ?? TONES.blue}`}>
            <Icon size={18} aria-hidden="true" />
          </span>
        ) : null}
      </div>

      {definition ? (
        <p className="mt-2.5 text-xs leading-5 text-slate-600 dark:text-slate-300">{definition}</p>
      ) : null}

      {hasDetails ? (
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="mt-2.5 inline-flex w-fit items-center gap-1.5 text-xs font-medium text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
          aria-expanded={open}
        >
          <BookOpen size={13} aria-hidden="true" />
          {open ? 'Hide explanation' : 'How to read this card'}
        </button>
      ) : null}

      {open ? (
        <dl className="mt-3 space-y-2.5 rounded-lg bg-slate-50 p-3 text-xs dark:bg-slate-800/60">
          {why ? (
            <div>
              <dt className="flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200">
                <Lightbulb size={12} aria-hidden="true" /> Why it matters
              </dt>
              <dd className="mt-1 leading-5 text-slate-500 dark:text-slate-400">{why}</dd>
            </div>
          ) : null}
          {how ? (
            <div>
              <dt className="flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200">
                <Calculator size={12} aria-hidden="true" /> How it is calculated
              </dt>
              <dd className="mt-1 leading-5 text-slate-500 dark:text-slate-400">{how}</dd>
            </div>
          ) : null}
          {comparison ? (
            <div>
              <dt className="flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200">
                <TrendingUp size={12} aria-hidden="true" /> Comparison
              </dt>
              <dd className="mt-1 leading-5 text-slate-500 dark:text-slate-400">{comparison}</dd>
            </div>
          ) : null}
        </dl>
      ) : null}
    </Card>
  )
}
