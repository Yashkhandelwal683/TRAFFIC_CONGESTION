export default function ChartTooltip({ active, payload, label, formatter }) {
  if (!active || !payload?.length) return null

  return (
    <div className="rounded-control border border-line bg-surface px-3 py-2 text-xs shadow-float">
      <p className="mb-1.5 font-semibold text-ink">{label}</p>
      <div className="space-y-1">
        {payload.map((entry, index) => (
          <div key={`${entry.name}-${index}`} className="flex items-center justify-between gap-5">
            <span className="flex items-center gap-1.5 text-muted">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: entry.color || entry.fill || '#3b82f6' }}
                aria-hidden="true"
              />
              {entry.name}
            </span>
            <span className="font-semibold tabular-nums text-ink">
              {formatter ? formatter(entry.value, entry) : entry.value}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}
