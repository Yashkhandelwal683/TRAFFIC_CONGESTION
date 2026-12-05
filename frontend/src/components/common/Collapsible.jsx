import { ChevronDown } from 'lucide-react'

/**
 * Accessible expandable disclosure built on native <details>/<summary>.
 * Stays keyboard-friendly and works without client-side open state.
 */
export default function Collapsible({
  title,
  subtitle,
  icon: Icon,
  children,
  open = false,
  className = '',
  summaryClassName = '',
  tone = 'slate',
}) {
  const tones = {
    slate: 'bg-slate-50 dark:bg-slate-800/50',
    blue: 'bg-blue-50 dark:bg-blue-500/10',
    amber: 'bg-amber-50 dark:bg-amber-500/10',
  }
  return (
    <details open={open} className={`group/details rounded-xl border border-slate-200 dark:border-slate-800 ${className}`}>
      <summary
        className={`flex w-full cursor-pointer select-none items-center gap-2.5 rounded-xl px-4 py-3 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800/70 ${tones[tone]} ${summaryClassName}`}
      >
        {Icon ? <Icon size={16} aria-hidden="true" className="shrink-0 text-slate-500 dark:text-slate-400" /> : null}
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">{title}</span>
          {subtitle ? (
            <span className="mt-0.5 block text-xs font-normal text-slate-500 dark:text-slate-400">{subtitle}</span>
          ) : null}
        </span>
        <ChevronDown
          size={16}
          aria-hidden="true"
          className="shrink-0 text-slate-400 transition-transform group-open/details:rotate-180"
        />
      </summary>
      <div className="border-t border-slate-200 px-4 py-4 dark:border-slate-800">{children}</div>
    </details>
  )
}
