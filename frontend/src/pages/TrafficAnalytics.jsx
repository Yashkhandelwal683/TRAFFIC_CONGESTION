import { useState } from 'react'
import { Activity, AlertTriangle, Clock3, Gauge, MapPin, RefreshCw, TrendingUp } from 'lucide-react'

import Card, { CardHeader } from '../components/common/Card'
import EmptyState from '../components/common/EmptyState'
import Button from '../components/common/Button'
import { Pill } from '../components/common/Badge'
import Notice from '../components/common/Notice'
import PageHeader from '../components/common/PageHeader'
import StatCard from '../components/dashboard/StatCard'
import FilterBar from '../components/dashboard/FilterBar'
import ChartCard from '../components/charts/ChartCard'
import InsightSection from '../components/dashboard/InsightSection'
import {
  AreaTrendChart,
  BarSeriesChart,
  CongestionPieChart,
} from '../components/charts/TrafficCharts'
import useApi from '../hooks/useApi'
import { getMlAnalytics, getMlSummary } from '../api/mlApi'
import {
  congestionDistributionData,
  formatIndex,
  formatNumber,
  formatPercent,
  hourLabel,
  sequenceTick,
} from '../utils/analytics'
import { computeAnalyticsInsights } from '../utils/insights'

const LOCATION_LIST = Array.from({ length: 36 }, (_, id) => ({
  id,
  label: `Location ${id}`,
}))

export default function TrafficAnalytics() {
  const [split, setSplit] = useState('test')
  const [locationId, setLocationId] = useState('all')
  const { data, error, loading, refetch } = useApi(
    () => getMlAnalytics({ split, locationId }),
    [split, locationId]
  )
  const summaryState = useApi(() => getMlSummary(split), [split])

  if (error) {
    return (
      <div className="space-y-5">
        <AnalyticsHeader />
        <Notice
          tone="danger"
          title="Analytics unavailable"
          action={
            <Button variant="secondary" onClick={refetch} className="!h-8 text-xs">
              <RefreshCw size={13} aria-hidden="true" />
              Retry
            </Button>
          }
        >
          {error.message ?? 'The analytics endpoint did not respond.'} The page aggregates real
          dataset rows on the server and cannot render synthetic placeholders.
        </Notice>
      </div>
    )
  }

  const peaks = data?.peak_hours ?? []
  const severe = data?.distribution?.find((item) => item.level === 'severe')

  return (
    <div className="space-y-5">
      <AnalyticsHeader rows={data?.rows} />

      <FilterBar
        idPrefix="analytics-split"
        split={split}
        onSplitChange={setSplit}
        locations={LOCATION_LIST}
        locationId={locationId}
        onLocationChange={setLocationId}
        showLocation
        onReset={() => {
          setSplit('test')
          setLocationId('all')
        }}
        resultCount={data?.rows ?? null}
        resultUnit="dataset rows"
      />

      {loading || !data ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-busy="true" aria-label="Loading analytics">
          {Array.from({ length: 4 }).map((_, index) => (
            <Card key={index} className="h-32 animate-pulse bg-elevated" />
          ))}
        </div>
      ) : (
        <AnalyticsBody
          data={data}
          split={split}
          locationId={locationId}
          peaks={peaks}
          severe={severe}
          summaryState={summaryState}
        />
      )}
    </div>
  )
}

function AnalyticsHeader({ rows }) {
  return (
    <PageHeader
      eyebrow="Operations"
      title="Traffic analytics"
      description="Sequence-level, hourly and per-sensor behaviour from the real SADG dataset. Every chart states its units and the conclusions the data supports."
      actions={
        <Pill>
          <Clock3 size={13} aria-hidden="true" />
          {rows != null ? `${formatNumber(rows)} dataset rows` : 'Live dataset aggregation'}
        </Pill>
      }
    />
  )
}

function AnalyticsBody({ data, split, locationId, peaks, severe, summaryState }) {
  const insights = computeAnalyticsInsights({ data, locationId, split })

  const trend = data.trend ?? []
  const trendValues = trend.map((t) => t.avg_volume)
  const tMaxIdx = trend.length ? trendValues.indexOf(Math.max(...trendValues)) : -1
  const tMinIdx = trend.length ? trendValues.indexOf(Math.min(...trendValues)) : -1

  const hours = data.hourly ?? []
  const weightedAverage = hours.length
    ? hours.reduce((sum, item) => sum + item.avg_volume * item.count, 0) /
      hours.reduce((sum, item) => sum + item.count, 0)
    : null
  const averageIndex = data.avg_volume ?? weightedAverage
  const busiest = hours.length
    ? hours.reduce((a, b) => (b.avg_volume > a.avg_volume ? b : a), hours[0])
    : null
  const quietest = hours.length
    ? hours.reduce((a, b) => (b.avg_volume < a.avg_volume ? b : a), hours[0])
    : null

  const dominant = [...congestionDistributionData(data.distribution)].sort(
    (a, b) => b.value - a.value
  )[0]

  const scope =
    locationId === 'all'
      ? 'across all 36 sensors'
      : `for sensor ${locationId} only (its own continuity of windows)`

  const firstHalfPeak = (() => {
    if (hours.length === 0) return null
    const sorted = [...hours].sort((a, b) => a.hour - b.hour)
    const firstHalf = sorted.slice(0, Math.floor(sorted.length / 2))
    if (!firstHalf.length) return null
    return firstHalf.reduce(
      (best, hour) => (hour.avg_volume > best.avg_volume ? hour : best),
      firstHalf[0]
    )
  })()

  const highSevereShare =
    data.distribution?.reduce(
      (sum, item) => sum + (item.level === 'high' || item.level === 'severe' ? item.share : 0),
      0
    ) ?? 0

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Average traffic index"
          value={formatIndex(averageIndex)}
          hint={`Mean of ${formatNumber(data.rows)} windows · normalized 0–1 index, not vehicles/hour.`}
          icon={Activity}
          tone="blue"
        />
        <StatCard
          label="Peak hour block"
          value={peaks[0] ? hourLabel(peaks[0].hour) : '—'}
          hint={
            peaks[0]
              ? `${periodLabel(peaks[0].hour)} · highest average index ${formatIndex(peaks[0].avg_volume)}.`
              : 'No peak data in this filter.'
          }
          icon={Clock3}
          tone="amber"
        />
        <StatCard
          label="Lag-1 correlation"
          value={formatIndex(data.lag1_correlation)}
          hint="How closely the latest reading tracks the next quarter-hour target."
          icon={TrendingUp}
          tone="emerald"
        />
        <StatCard
          label="Severe share"
          value={severe ? formatPercent(severe.share) : '—'}
          hint={
            severe
              ? `${formatNumber(severe.count)} windows at or above the train P85 cut.`
              : 'No classification data.'
          }
          icon={AlertTriangle}
          tone="rose"
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <ChartCard
          className="xl:col-span-2"
          title="Traffic index by sequence position"
          subtitle={
            locationId === 'all'
              ? `Average index per window position across locations (${scope}).`
              : `Average index per window position ${scope}.`
          }
          interpretation={
            trend.length
              ? `Highest average near sequence #${trend[tMaxIdx].sequence_index} (${formatIndex(
                  trendValues[tMaxIdx]
                )}); lowest near #${trend[tMinIdx].sequence_index} (${formatIndex(
                  trendValues[tMinIdx]
                )}); the block ends ${
                  trendValues[trendValues.length - 1] >= trendValues[0]
                    ? 'at or above where it began'
                    : 'below where it began'
                }. ${locationId === 'all' ? 'Network-wide averaging smooths per-sensor spikes.' : 'Single-location view; no cross-sensor averaging.'}`
              : 'No observations match the selected filters.'
          }
        >
          {trend.length ? (
            <AreaTrendChart
              data={trend}
              xKey="sequence_index"
              yKey="avg_volume"
              name="Average traffic index"
              tickFormatter={sequenceTick}
              height={300}
            />
          ) : (
            <EmptyState description="No observations match the selected filters." />
          )}
        </ChartCard>

        <ChartCard
          title="Congestion distribution"
          subtitle="Train-quantile thresholds (P25 / P60 / P85)."
          interpretation={
            dominant
              ? `"${dominant.label}" is the largest class at ${dominant.percentage.toFixed(
                  1
                )}% of filtered rows; ${highSevereShare.toFixed(
                  1
                )}% combined sit in high or severe condition.`
              : 'No classification data.'
          }
        >
          <CongestionPieChart
            data={congestionDistributionData(data.distribution)}
            height={220}
          />
        </ChartCard>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard
          title="Average traffic index by hour"
          subtitle="Decoded from the dataset's one-hot hour block (feature_15–38)."
          interpretation={
            hours.length
              ? `Busiest: ${hourLabel(busiest.hour)} at ${formatIndex(
                  busiest.avg_volume
                )}; quietest: ${hourLabel(quietest.hour)} at ${formatIndex(
                  quietest.avg_volume
                )}. ${firstHalfPeak ? `The strongest block in the first cycle half is ${hourLabel(firstHalfPeak.hour)}.` : ''}`
              : 'No hourly data for the current filters.'
          }
        >
          {hours.length ? (
            <BarSeriesChart
              data={hours.map((item) => ({
                label: hourLabel(item.hour),
                avgVolume: item.avg_volume,
              }))}
              height={290}
              tickInterval={3}
              highlightPeak
            />
          ) : (
            <EmptyState description="No hourly data for the current filters." />
          )}
        </ChartCard>

        <Card className="p-5">
          <CardHeader
            title="Busiest hour blocks"
            subtitle="Ranked by average observed traffic index in the current filter."
            action={
              peaks[0] ? (
                <Pill className="shrink-0">
                  <Gauge size={12} aria-hidden="true" />
                  {periodLabel(peaks[0].hour)} peak
                </Pill>
              ) : null
            }
          />
          {peaks.length ? (
            <ol className="mt-4 space-y-3.5">
              {peaks.slice(0, 5).map((item, index) => (
                <li key={item.hour}>
                  <div className="flex items-center justify-between gap-3 text-xs">
                    <span className="flex items-center gap-2 font-medium text-ink">
                      <span className="flex h-5 w-5 items-center justify-center rounded bg-elevated text-[10px] tabular-nums text-muted">
                        {index + 1}
                      </span>
                      {hourLabel(item.hour)}
                    </span>
                    <span className="text-[11px] tabular-nums text-muted">
                      avg {formatIndex(item.avg_volume)} · {formatNumber(item.count)} windows
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-elevated">
                    <div
                      className="h-full rounded-full bg-blue-500"
                      style={{
                        width: `${peaks[0].avg_volume ? (item.avg_volume / peaks[0].avg_volume) * 100 : 0}%`,
                      }}
                      aria-hidden="true"
                    />
                  </div>
                </li>
              ))}
            </ol>
          ) : (
            <EmptyState className="mt-4" description="No peak-hour data for this filter." />
          )}
          <p className="mt-4 text-[11px] leading-5 text-muted">
            Window counts show how much data backs each hour claim. A block with thousands of
            windows is far more reliable than one with a few dozen.
          </p>
        </Card>
      </div>

      <InsightSection
        insights={insights}
        title="Findings from the current filter"
        subtitle="Always matching the filters selected above."
      />

      <LocationProfile data={data} locationId={locationId} />
    </>
  )
}

function LocationProfile({ data, locationId }) {
  return (
    <Card className="p-5">
      <CardHeader
        title="Location load profile"
        subtitle={
          locationId === 'all'
            ? 'Highest and lowest average traffic index across sensor locations.'
            : `Profile for location ${locationId}.`
        }
      />
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <LocationList
          label="Highest average index"
          tone="rose"
          rows={data.top_locations ?? []}
        />
        <LocationList
          label="Lowest average index"
          tone="emerald"
          rows={data.lowest_locations ?? []}
        />
      </div>
      <p className="mt-4 flex flex-wrap items-start gap-1.5 border-t border-line pt-3 text-[11px] leading-5 text-muted">
        <MapPin size={12} aria-hidden="true" className="mt-0.5 shrink-0" />
        Load differences are genuine dataset properties, but the export stores only per-location
        constant codes (lanes / direction). The ranking is the extent of what the data supports.
      </p>
    </Card>
  )
}

function LocationList({ label, rows, tone }) {
  return (
    <div>
      <p className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
        <span className={`h-1.5 w-1.5 rounded-full ${tone === 'rose' ? 'bg-rose-500' : 'bg-emerald-500'}`} aria-hidden="true" />
        {label}
      </p>
      <ul className="mt-2 space-y-1.5">
        {rows.length ? (
          rows.map((item) => (
            <li
              key={item.location_id}
              className="flex items-center justify-between gap-3 rounded-control border border-line bg-elevated/40 px-3 py-2 text-xs"
            >
              <span className="font-medium text-ink">Location {item.location_id}</span>
              <span className="text-right text-[11px] tabular-nums text-muted">
                avg {formatIndex(item.avg_volume)} · max {formatIndex(item.max_volume)}
                <span className="hidden sm:inline"> · {formatNumber(item.sample_count)} windows</span>
              </span>
            </li>
          ))
        ) : (
          <li className="rounded-control border border-dashed border-line px-3 py-4 text-center text-xs text-muted">
            No location data.
          </li>
        )}
      </ul>
    </div>
  )
}

function periodLabel(hour) {
  if (hour == null) return 'Unknown'
  if (hour >= 5 && hour < 12) return 'Morning'
  if (hour >= 12 && hour < 17) return 'Afternoon'
  if (hour >= 17 && hour < 22) return 'Evening'
  return 'Night'
}
