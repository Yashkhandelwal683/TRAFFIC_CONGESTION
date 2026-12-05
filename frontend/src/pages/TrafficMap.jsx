import { useState } from 'react'
import { AlertTriangle, Gauge, Layers, MapPin, RefreshCw } from 'lucide-react'

import Card, { CardHeader } from '../components/common/Card'
import EmptyState from '../components/common/EmptyState'
import Button from '../components/common/Button'
import Notice from '../components/common/Notice'
import PageHeader from '../components/common/PageHeader'
import Skeleton from '../components/common/Skeleton'
import StatCard from '../components/dashboard/StatCard'
import { CongestionBadge } from '../components/common/Badge'
import FilterBar from '../components/dashboard/FilterBar'
import { AreaTrendChart, CongestionPieChart } from '../components/charts/TrafficCharts'
import useApi from '../hooks/useApi'
import { getMlAnalytics, getMlSummary } from '../api/mlApi'
import { congestionDistributionData, formatIndex, formatNumber } from '../utils/analytics'
import { CONGESTION_ORDER, CONGESTION_META } from '../utils/constants'

const LOCATION_LIST = Array.from({ length: 36 }, (_, id) => ({
  id,
  label: `Location ${id}`,
}))

const TILE_TONES = {
  low: 'border-emerald-200 bg-emerald-50 hover:border-emerald-300 dark:border-emerald-500/25 dark:bg-emerald-500/10',
  moderate: 'border-amber-200 bg-amber-50 hover:border-amber-300 dark:border-amber-500/25 dark:bg-amber-500/10',
  high: 'border-orange-200 bg-orange-50 hover:border-orange-300 dark:border-orange-500/25 dark:bg-orange-500/10',
  severe: 'border-rose-200 bg-rose-50 hover:border-rose-300 dark:border-rose-500/25 dark:bg-rose-500/10',
  unknown: 'border-line bg-elevated hover:border-line-strong',
}

export default function TrafficMap() {
  const [split, setSplit] = useState('test')
  const [locationId, setLocationId] = useState(0)

  const summaryState = useApi(() => getMlSummary(split), [split])
  const analyticsState = useApi(() => getMlAnalytics({ split, locationId }), [split, locationId])

  const retry = () => {
    summaryState.refetch()
    analyticsState.refetch()
  }

  if (summaryState.error && analyticsState.error) {
    return (
      <div className="space-y-5">
        <MapHeader />
        <Notice
          tone="danger"
          title="Network map unavailable"
          action={
            <Button variant="secondary" onClick={retry} className="!h-8 text-xs">
              <RefreshCw size={13} aria-hidden="true" />
              Retry
            </Button>
          }
        >
          {summaryState.error.message ?? analyticsState.error.message}
        </Notice>
      </div>
    )
  }

  const summary = summaryState.data
  const analytics = analyticsState.data

  return (
    <div className="space-y-5">
      <MapHeader />

      <FilterBar
        idPrefix="map-split"
        split={split}
        onSplitChange={setSplit}
        locations={LOCATION_LIST}
        locationId={locationId}
        onLocationChange={setLocationId}
        showLocation
        includeAllLocations={false}
        onReset={() => {
          setSplit('test')
          setLocationId(0)
        }}
        resultCount={summary?.rows ?? null}
        resultUnit="observations in partition"
      />

      {summaryState.loading || analyticsState.loading || !summary || !analytics ? (
        <MapSkeleton />
      ) : (
        <MapBody
          summary={summary}
          analytics={analytics}
          split={split}
          locationId={locationId}
          setLocationId={setLocationId}
        />
      )}
    </div>
  )
}

function MapHeader() {
  return (
    <PageHeader
      eyebrow="Network operations"
      title="Sensor network map"
      description="Schematic 6×6 view of the 36 SADG sensor locations. The dataset has no GPS coordinates, so tiles represent sensor identity, not geographic position."
      actions={
        <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 py-1 text-[11px] font-medium text-muted">
          <MapPin size={12} aria-hidden="true" />
          Schematic layout
        </span>
      }
    />
  )
}

function MapBody({ summary, analytics, split, locationId, setLocationId }) {
  const statusMap = new Map(
    (summary.location_status ?? []).map((entry) => [entry.location_id, entry])
  )
  const selectedStatus = statusMap.get(locationId)
  const statuses = summary.location_status ?? []

  const counts = statuses.reduce(
    (acc, entry) => {
      const level = entry.latest_level
      if (level in acc) acc[level] += 1
      return acc
    },
    { low: 0, moderate: 0, high: 0, severe: 0 }
  )
  const unknown = Math.max(0, (summary.locations ?? 36) - statuses.length)
  const latestWindow = statuses.length
    ? Math.max(...statuses.map((entry) => entry.latest_sample_index ?? 0))
    : null
  const splitLabel = split === 'all' ? 'all partitions' : `${split} partition`

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Sensors reporting"
          value={`${statuses.length}/${summary.locations ?? 36}`}
          hint={`Latest observed window per sensor · ${splitLabel}.`}
          icon={MapPin}
          tone="blue"
        />
        <StatCard
          label="Network index"
          value={formatIndex(summary.avg_volume, 3)}
          hint="Average normalized traffic index across the selected partition."
          icon={Gauge}
          tone="emerald"
        />
        <StatCard
          label="High-risk sites"
          value={formatNumber(counts.high + counts.severe)}
          hint={`${counts.high} high · ${counts.severe} severe in the latest window.`}
          icon={AlertTriangle}
          tone="rose"
        />
        <StatCard
          label="Latest sequence"
          value={latestWindow === null ? '—' : `#${formatNumber(latestWindow)}`}
          hint={`${formatNumber(analytics.rows)} observed windows for location ${locationId}.`}
          icon={Layers}
          tone="slate"
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="p-5 xl:col-span-2">
          <CardHeader
            title="Location grid"
            subtitle="Tile colour = latest congestion class · click a location to inspect it"
            action={
              <span className="rounded-full border border-line px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
                Latest window
              </span>
            }
          />

          <div className="mt-5 grid grid-cols-4 gap-2 sm:grid-cols-6 sm:gap-2.5">
            {Array.from({ length: 36 }, (_, id) => {
              const status = statusMap.get(id)
              const level = status?.latest_level
              const meta = level ? CONGESTION_META[level] : null
              const isActive = id === locationId
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setLocationId(id)}
                  className={`group relative flex aspect-square flex-col justify-between rounded-control border p-2 text-left transition-all focus:outline-none focus:ring-2 focus:ring-accent ${
                    TILE_TONES[level] ?? TILE_TONES.unknown
                  } ${isActive ? 'ring-2 ring-accent ring-offset-2 ring-offset-surface' : ''}`}
                  aria-label={`Location ${id}${meta ? `, ${meta.label}` : ', no data'}`}
                  aria-pressed={isActive}
                >
                  <span className="text-[10px] font-semibold text-muted">L{id}</span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold tabular-nums text-ink">
                      {status?.latest_volume == null ? '—' : formatIndex(status.latest_volume, 2)}
                    </span>
                    {meta ? (
                      <span className="mt-0.5 flex items-center gap-1 text-[9px] font-medium text-muted">
                        <span className={`h-1 w-1 rounded-full ${meta.dot}`} aria-hidden="true" />
                        <span className="truncate">{meta.label}</span>
                      </span>
                    ) : (
                      <span className="mt-0.5 block text-[9px] text-muted">No data</span>
                    )}
                  </span>
                </button>
              )
            })}
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-line pt-3">
            {CONGESTION_ORDER.map((level) => (
              <span key={level} className="flex items-center gap-1.5 text-[11px] text-muted">
                <span className={`h-1.5 w-1.5 rounded-full ${CONGESTION_META[level].dot}`} aria-hidden="true" />
                {CONGESTION_META[level].label}
                <span className="font-semibold tabular-nums text-ink">{counts[level]}</span>
              </span>
            ))}
            {unknown > 0 ? (
              <span className="flex items-center gap-1.5 text-[11px] text-muted">
                <span className="h-1.5 w-1.5 rounded-full bg-slate-300" aria-hidden="true" />
                No data
                <span className="font-semibold tabular-nums text-ink">{unknown}</span>
              </span>
            ) : null}
            <span className="ml-auto text-[10px] text-muted">Schematic only · no GPS coordinates</span>
          </div>
        </Card>

        <div className="space-y-4">
          <Card className="p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="eyebrow">Selected location</p>
                <h2 className="mt-1 text-lg font-semibold tracking-[-0.02em] text-ink">
                  Location {locationId}
                </h2>
                <p className="mt-0.5 text-[11px] text-muted">
                  {selectedStatus
                    ? `${splitLabel} · latest window #${selectedStatus.latest_sample_index}`
                    : `No observation in the ${splitLabel}`}
                </p>
              </div>
              {selectedStatus ? <CongestionBadge level={selectedStatus.latest_level} /> : null}
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-control border border-line bg-elevated/50 p-3">
                <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">Latest index</p>
                <p className="metric-value mt-1 text-xl">
                  {selectedStatus ? formatIndex(selectedStatus.latest_volume, 3) : '—'}
                </p>
              </div>
              <div className="rounded-control border border-line bg-elevated/50 p-3">
                <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">Windows</p>
                <p className="metric-value mt-1 text-xl">{formatNumber(analytics.rows)}</p>
              </div>
            </div>

            <div className="mt-4 border-t border-line pt-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-ink">Observed sequence</p>
                <span className="text-[10px] text-muted">Average index</span>
              </div>
              {analytics.trend?.length ? (
                <div className="mt-1">
                  <AreaTrendChart
                    data={analytics.trend}
                    xKey="sequence_index"
                    yKey="avg_volume"
                    name="Location index"
                    tickFormatter={(value) => `#${Number(value)}`}
                    height={158}
                  />
                </div>
              ) : (
                <EmptyState className="mt-3 !min-h-[120px]" description="No trend rows for this location." />
              )}
            </div>
          </Card>

          <Card className="p-5">
            <CardHeader
              title="Network averages"
              subtitle="Rows by congestion class across all locations"
            />
            <div className="mt-2">
              <CongestionPieChart data={congestionDistributionData(summary.distribution)} height={176} />
            </div>
          </Card>
        </div>
      </div>
    </>
  )
}

function MapSkeleton() {
  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <Card key={index} className="p-5">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="mt-4 h-8 w-24" />
            <Skeleton className="mt-3 h-3 w-full" />
          </Card>
        ))}
      </div>
      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="p-5 xl:col-span-2">
          <Skeleton className="h-4 w-32" />
          <div className="mt-5 grid grid-cols-4 gap-2 sm:grid-cols-6">
            {Array.from({ length: 36 }).map((_, index) => (
              <Skeleton key={index} className="aspect-square w-full" />
            ))}
          </div>
        </Card>
        <Card className="p-5">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="mt-4 h-20 w-full" />
          <Skeleton className="mt-4 h-40 w-full" />
        </Card>
      </div>
    </div>
  )
}
