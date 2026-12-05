import { RotateCcw, SlidersHorizontal } from 'lucide-react'
import Card from '../common/Card'
import Button from '../common/Button'

export default function FilterBar({
  idPrefix = 'ml-filter',
  split,
  onSplitChange,
  locations = [],
  locationId,
  onLocationChange,
  showLocation = false,
  includeAllLocations = true,
  onReset,
  resultCount,
  resultUnit = 'matching rows',
}) {
  return (
    <Card className="p-2.5">
      <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
        <div className="flex flex-wrap items-center gap-2">
          <span className="hidden items-center gap-1.5 pl-1 pr-1 text-xs font-semibold text-muted sm:flex">
            <SlidersHorizontal size={13} aria-hidden="true" />
            View
          </span>

          <label className="sr-only" htmlFor={`${idPrefix}-split`}>
            Dataset partition
          </label>
          <select
            id={`${idPrefix}-split`}
            className="input !h-9 w-auto min-w-[9.5rem] !py-0 text-xs font-medium"
            value={split}
            onChange={(event) => onSplitChange(event.target.value)}
          >
            <option value="all">All partitions</option>
            <option value="train">Train partition</option>
            <option value="test">Test partition</option>
          </select>

          {showLocation ? (
            <>
              <label className="sr-only" htmlFor={`${idPrefix}-location`}>
                Sensor location
              </label>
              <select
                id={`${idPrefix}-location`}
                className="input !h-9 w-auto min-w-[9.5rem] !py-0 text-xs font-medium"
                value={locationId ?? 'all'}
                onChange={(event) =>
                  onLocationChange(event.target.value === 'all' ? 'all' : Number(event.target.value))
                }
              >
                {includeAllLocations ? <option value="all">All sensor locations</option> : null}
                {(locations ?? []).map((location) => (
                  <option key={location.id} value={location.id}>
                    {location.label}
                  </option>
                ))}
              </select>
            </>
          ) : null}

          {onReset ? (
            <Button variant="ghost" onClick={onReset} className="!h-9 !px-2.5 text-xs">
              <RotateCcw size={13} aria-hidden="true" />
              Reset
            </Button>
          ) : null}
        </div>

        <span className="flex items-center gap-1.5 text-xs text-muted lg:ml-auto lg:pr-1">
          <span className="font-semibold tabular-nums text-ink">
            {typeof resultCount === 'number' ? resultCount.toLocaleString('en-IN') : '—'}
          </span>
          {resultUnit}
        </span>
      </div>
    </Card>
  )
}
