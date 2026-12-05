export default function SegmentedControl({
  options,
  value,
  onChange,
  label,
  className = '',
}) {
  return (
    <div
      className={`inline-flex items-center gap-0.5 rounded-control border border-line bg-elevated p-0.5 ${className}`}
      role="group"
      aria-label={label}
    >
      {options.map((option) => {
        const active = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            onClick={() => onChange(option.value)}
            aria-pressed={active}
            className={`rounded-[7px] px-3 py-1.5 text-xs font-semibold transition-colors ${
              active
                ? 'border border-line bg-surface text-ink shadow-sm'
                : 'border border-transparent text-muted hover:text-ink'
            }`}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}
