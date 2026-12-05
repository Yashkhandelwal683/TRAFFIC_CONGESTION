import {
  Activity,
  AlertTriangle,
  Database,
  Gauge,
  RefreshCw,
  TrendingUp,
} from 'lucide-react'
import { useState } from 'react'

import Card, { CardHeader } from '../components/common/Card'
import EmptyState from '../components/common/EmptyState'
import Button from '../components/common/Button'
import Notice from '../components/common/Notice'
import PageHeader from '../components/common/PageHeader'
import SegmentedControl from '../components/common/SegmentedControl'
import Skeleton from '../components/common/Skeleton'
import StatCard from '../components/dashboard/StatCard'
import InsightSection from '../components/dashboard/InsightSection'
import { CongestionBadge } from '../components/common/Badge'
import ChartCard from '../components/charts/ChartCard'
import {
  AreaTrendChart,
  BarSeriesChart,
  CongestionPieChart,
} from '../components/charts/TrafficCharts'
import DataTable from '../components/tables/DataTable'
import useApi from '../hooks/useApi'
import { getMlSummary, getMlAnalytics, getMlInfo } from '../api/mlApi'
import {
  congestionDistributionData,
  formatIndex,
  formatNumber,
  formatPercent,
  hourLabel,
  sequenceTick,
} from '../utils/analytics'
import { computeDashboardInsights } from '../utils/insights'
import { CONGESTION_META, CONGESTION_ORDER } from '../utils/constants'

const SPLIT_OPTIONS = [
  { value: 'test', label: 'Test' },
  { value: 'train', label: 'Train' },
  { value: 'all', label: 'All' },
]

const RECENT_COLUMNS = [
  {
    key: 'location_id',
    header: 'Sensor',
    render: (row) => (
      <div>
        <p className="font-medium text-ink">Location {row.location_id}</p>
        <p className="text-[11px] text-muted">Sequence #{row.sample_index}</p>
      </div>
    ),
  },
  {
    key: 'hour_of_day',
    header: 'Hour',
    render: (row) => (row.hour_of_day === null ? '—' : hourLabel(row.hour_of_day)),
  },
  {
    key: 'volume',
    header: 'Index',
    align: 'right',
    render: (row) => (
      <span className="font-semibold text-ink tabular-nums">{formatIndex(row.volume)}</span>
    ),
  },
  {
    key: 'congestion_level',
    header: 'State',
    sortable: false,
    render: (row) => <CongestionBadge level={row.congestion_level} />,
  },
]

export default function Dashboard() {
  const [split, setSplit] = useState('test')
  const summaryState = useApi(() => getMlSummary(split), [split])
  const analyticsState = useApi(() => getMlAnalytics({ split }), [split])
  const infoState = useApi(() => getMlInfo(), [])

  const refresh = () => {
    summaryState.refetch()
    analyticsState.refetch()
  }

  if (summaryState.error || analyticsState.error) {
    const message = summaryState.error?.message ?? analyticsState.error?.message
    return (
      <div className="space-y-5">
        <DashboardHeader split={split} setSplit={setSplit} onRefresh={refresh} />
        <Notice
          tone="danger"
          title="Data layer unavailable"
          action={
            <Button variant="secondary" onClick={refresh} className="!h-8 text-xs">
              <RefreshCw size={13} aria-hidden="true" />
              Retry
            </Button>
          }
        >
          {message ?? 'The dataset API did not respond. The dashboard does not fall back to synthetic data.'}
        </Notice>
      </div>
    )
  }

  const summary = summaryState.data
  const analytics = analyticsState.data
  const info = infoState.data

  return (
    <div className="space-y-5">
      <DashboardHeader split={split} setSplit={setSplit} onRefresh={refresh} />

      {summaryState.loading || analyticsState.loading || !summary || !analytics ? (
        <DashboardSkeleton />
      ) : (
        <DashboardBody
          summary={summary}
          analytics={analytics}
          info={info}
          split={split}
        />
      )}
    </div>
  )
}

function DashboardHeader({ split, setSplit, onRefresh }) {
  return (
    <PageHeader
      eyebrow="Network overview"
      title="Traffic command center"
      description="Current network state from the persisted SADG dataset. Every value is computed server-side from observed windows — no live feed or synthetic traffic is used."
      actions={
        <>
          <SegmentedControl
            options={SPLIT_OPTIONS}
            value={split}
            onChange={setSplit}
            label="Dataset partition"
          />
          <Button variant="secondary" onClick={onRefresh} className="!w-9 !px-0" aria-label="Refresh dashboard">
            <RefreshCw size={15} aria-hidden="true" />
          </Button>
        </>
      }
    />
  )
}

function DashboardBody({ summary, analytics, info, split }) {
  const insights = computeDashboardInsights({ summary, analytics, info }).slice(0, 4)
  const distribution = congestionDistributionData(analytics.distribution)
  const severe = distribution.find((item) => item.level === 'severe')
  const high = distribution.find((item) => item.level === 'high')
  const exposure = (high?.percentage ?? 0) + (severe?.percentage ?? 0)

  const peak = analytics.peak_hours?.[0]
  const quiet = analytics.peak_hours?.[analytics.peak_hours.length - 1]
  const trend = analytics.trend ?? []
  const trendValues = trend.map((item) => item.avg_volume)
  const trendMaxIdx = trend.length ? trendValues.indexOf(Math.max(...trendValues)) : -1
  const trendMinIdx = trend.length ? trendValues.indexOf(Math.min(...trendValues)) : -1
  const hours = analytics.hourly ?? []
  const topLocations = analytics.top_locations ?? []
  const splitLabel = split === 'all' ? 'all partitions' : `${split} partition`

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Network index"
          value={formatIndex(summary.avg_volume, 3)}
          hint={`Mean normalized traffic index across ${formatNumber(summary.rows)} observed windows.`}
          icon={Gauge}
          tone="blue"
          footer={<IndexScale value={summary.avg_volume} />}
        />
        <StatCard
          label="Peak period"
          value={peak ? hourLabel(peak.hour) : '—'}
          hint={
            peak
              ? `Average index ${formatIndex(peak.avg_volume, 3)}${quiet && quiet.hour !== peak.hour ? ` · quietest ${hourLabel(quiet.hour)}` : ''}.`
              : 'No hourly profile for this partition.'
          }
          icon={Activity}
          tone="amber"
        />
        <StatCard
          label="High + severe exposure"
          value={formatPercent(exposure)}
          hint={`${formatPercent(severe?.percentage ?? 0)} severe · threshold ≥ ${formatIndex(summary.thresholds?.severe, 3)} index.`}
          icon={AlertTriangle}
          tone="rose"
          footer={<DistributionBar distribution={distribution} />}
        />
        <StatCard
          label="Sensors monitored"
          value={formatNumber(summary.locations)}
          hint={`${splitLabel} · ${formatNumber(info?.dataset?.rows)} total observations in the dataset.`}
          icon={Database}
          tone="slate"
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <ChartCard
          className="xl:col-span-2"
          title="Network traffic index"
          subtitle={`Average index per sequence position · ${splitLabel}`}
          action={<span className="text-[11px] font-medium text-muted">0–1 scale</span>}
          interpretation={
            trend.length
              ? `Across ${trend.length} sequence positions the network average ranges from ${formatIndex(trendValues[trendMinIdx], 3)} near #${trend[trendMinIdx].sequence_index} to ${formatIndex(trendValues[trendMaxIdx], 3)} near #${trend[trendMaxIdx].sequence_index}.`
              : undefined
          }
        >
          {trend.length ? (
            <AreaTrendChart
              data={trend}
              xKey="sequence_index"
              yKey="avg_volume"
              name="Network index"
              tickFormatter={sequenceTick}
              height={292}
            />
          ) : (
            <EmptyState description="No sequence observations for this partition." />
          )}
        </ChartCard>

        <ChartCard
          title="Network composition"
          subtitle="Observed windows by congestion class"
          interpretation="Classes are fixed percentile bands learned from train-partition targets (P25/P60/P85)."
        >
          <CongestionPieChart data={distribution} height={236} />
        </ChartCard>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard
          title="Hourly profile"
          subtitle="Average index by decoded hour of day"
          interpretation={
            peak
              ? `Traffic peaks at ${hourLabel(peak.hour)} and reaches its low at ${quiet ? hourLabel(quiet.hour) : '—'}. Hour blocks aggregate matching slots across the selected partition.`
              : 'No hourly rows are available for this partition.'
          }
        >
          {hours.length ? (
            <BarSeriesChart
              data={hours.map((item) => ({
                label: hourLabel(item.hour),
                avgVolume: item.avg_volume,
              }))}
              height={286}
              tickInterval={3}
              highlightPeak
            />
          ) : (
            <EmptyState description="No hourly profile for this partition." />
          )}
        </ChartCard>

        <ChartCard
          title="Highest-load locations"
          subtitle="Ranked by average observed traffic index"
          interpretation={
            topLocations.length
              ? `Location ${topLocations[0].location_id} leads this partition with an average index of ${formatIndex(topLocations[0].avg_volume, 3)}.`
              : undefined
          }
        >
          {topLocations.length ? (
            <BarSeriesChart
              data={topLocations.map((item) => ({
                label: `L${item.location_id}`,
                avgVolume: item.avg_volume,
              }))}
              height={286}
              highlightPeak
              color="#0f766e"
            />
          ) : (
            <EmptyState description="No location ranking for this partition." />
          )}
        </ChartCard>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="overflow-hidden xl:col-span-2">
          <div className="px-5 pb-2 pt-5">
            <CardHeader
              title="Latest sequence windows"
              subtitle="Most recent observed window per sensor in this partition · dataset-backed, not live"
            />
          </div>
          <DataTable
            columns={RECENT_COLUMNS}
            data={summary.recent ?? []}
            initialSort={{ key: 'location_id', direction: 'asc' }}
            initialPageSize={6}
            pageSizeOptions={[6, 12, 24]}
            showPageSize={false}
            caption="Latest dataset windows"
          />
        </Card>

        <Card className="p-5">
          <CardHeader
            eyebrow="Reference"
            title="Class thresholds"
            subtitle="Train-quantile cuts used across every view."
          />
          <div className="mt-4 space-y-2">
            {CONGESTION_ORDER.map((level) => {
              const meta = CONGESTION_META[level]
              const range =
                level === 'low'
                  ? `< ${formatIndex(summary.thresholds?.moderate, 3)}`
                  : level === 'moderate'
                    ? `${formatIndex(summary.thresholds?.moderate, 3)}–${formatIndex(summary.thresholds?.high, 3)}`
                    : level === 'high'
                      ? `${formatIndex(summary.thresholds?.high, 3)}–${formatIndex(summary.thresholds?.severe, 3)}`
                      : `≥ ${formatIndex(summary.thresholds?.severe, 3)}`
              return (
                <div key={level} className="flex items-center gap-2.5 rounded-control border border-line px-3 py-2">
                  <span className={`status-dot ${meta.dot}`} aria-hidden="true" />
                  <span className="text-xs font-medium text-ink">{meta.label}</span>
                  <span className="ml-auto text-[11px] tabular-nums text-muted">{range}</span>
                </div>
              )
            })}
          </div>
          <div className="mt-4 flex items-start gap-2 border-t border-line pt-3 text-[11px] leading-5 text-muted">
            <TrendingUp size={13} aria-hidden="true" className="mt-0.5 shrink-0" />
            <p>
              Traffic index is a normalized 0–1 value, not a vehicle count. Camera counts on the
              Video page use a separate capacity-based scale.
            </p>
          </div>
        </Card>
      </div>

      <InsightSection
        insights={insights}
        title="Operational signals"
        subtitle="The highest-value facts derived from the current partition."
      />
    </>
  )
}

function IndexScale({ value }) {
  const pct = Math.max(0, Math.min(1, Number(value) || 0)) * 100
  return (
    <div>
      <div className="h-1 overflow-hidden rounded-full bg-line">
        <div className="h-full rounded-full bg-blue-500" style={{ width: `${pct}%` }} />
      </div>
      <div className="mt-1 flex justify-between text-[10px] tabular-nums text-muted">
        <span>0.0</span>
        <span>1.0</span>
      </div>
    </div>
  )
}

function DistributionBar({ distribution }) {
  return (
    <div className="flex h-1.5 overflow-hidden rounded-full bg-line">
      {distribution.map((item) => (
        <span
          key={item.level}
          className="h-full"
          style={{ width: `${item.percentage}%`, backgroundColor: item.color }}
          title={`${item.label}: ${item.percentage}%`}
        />
      ))}
    </div>
  )
}

function DashboardSkeleton() {
  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <Card key={index} className="p-5">
            <div className="flex items-start justify-between gap-3">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-8 w-8" />
            </div>
            <Skeleton className="mt-4 h-8 w-32" />
            <Skeleton className="mt-3 h-3 w-full" />
          </Card>
        ))}
      </div>
      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <div className="p-5">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="mt-2 h-3 w-64" />
          </div>
          <div className="px-5 pb-5">
            <Skeleton className="h-[292px] w-full" />
          </div>
        </Card>
        <Card className="p-5">
          <Skeleton className="h-4 w-36" />
          <Skeleton className="mt-2 h-3 w-48" />
          <Skeleton className="mx-auto mt-6 h-[236px] w-full" />
        </Card>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {Array.from({ length: 2 }).map((_, index) => (
          <Card key={index} className="p-5">
            <Skeleton className="h-4 w-36" />
            <Skeleton className="mt-2 h-3 w-52" />
            <Skeleton className="mt-5 h-[286px] w-full" />
          </Card>
        ))}
      </div>
    </div>
  )
}
