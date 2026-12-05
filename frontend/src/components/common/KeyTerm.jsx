import { Info } from 'lucide-react'
import { GLOSSARY } from '../../utils/glossary'

export default function KeyTerm({ term, children, className = '' }) {
  const entry = GLOSSARY[term]
  if (!entry) return <span className={className}>{children ?? term}</span>

  return (
    <span className={`group/key relative inline-block ${className}`}>
      <button
        type="button"
        className="inline-flex cursor-help items-baseline gap-0.5 border-b border-dashed border-slate-400 text-left hover:border-blue-500 focus-visible:border-blue-500 dark:border-slate-500 dark:hover:border-blue-400"
        aria-label={`Definition: ${entry.title}`}
      >
        {children ?? term}
        <Info size={11} aria-hidden="true" className="relative top-[1px] shrink-0 text-slate-400 group-hover/key:text-blue-600 dark:text-slate-500 dark:group-hover/key:text-blue-400" />
      </button>
      <span
        role="tooltip"
        className="invisible pointer-events-none absolute bottom-full left-0 z-40 mb-1.5 w-72 translate-y-1 rounded-lg border border-slate-200 bg-white p-3 text-xs leading-5 normal-case opacity-0 shadow-lg transition-all duration-150 group-hover/key:visible group-hover/key:translate-y-0 group-hover/key:opacity-100 group-focus-within/key:visible group-focus-within/key:opacity-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
      >
        <span className="mb-0.5 block font-semibold text-slate-900 dark:text-white">{entry.title}</span>
        <span className="block font-normal">{entry.body}</span>
      </span>
    </span>
  )
}
