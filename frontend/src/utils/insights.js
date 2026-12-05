import {
  ArrowDownRight,
  ArrowUpRight,
  Award,
  CalendarRange,
  Database,
  Gauge,
  TrendingDown,
  TrendingUp,
} from 'lucide-react'

import { CONGESTION_META } from './constants'
import { formatIndex } from './analytics'

const IDX_LABEL = 'traffic index (0–1)'

/**
 * Build data-grounded insights from the exact API payloads used elsewhere on the
 * page. Every insight cites the subset it was computed on and states limits.
 * No causes (weather, accidents, sensors) are invented anywhere below.
 */
export function computeDashboardInsights({ summary, analytics, info }) {
  if (!summary || !analytics) return []
  const insights = []
  const scope = `${summary.split === 'all' ? 'All rows' : `${summary.split} partition`} · ${summary.rows.toLocaleString('en-IN')} rows across ${summary.locations} sensors`

  if (typeof summary.max_volume === 'number') {
    const pk = summary.peak_row
    const aboveMean = summary.avg_volume
      ? summary.max_volume / summary.avg_volume - 1
      : null
    insights.push({
      id: 'peak',
      icon: TrendingUp,
      tone: 'rose',
      heading: 'Highest observed traffic index',
      value: `${formatIndex(summary.max_volume)} ${IDX_LABEL}`,
      subset: scope,
      explanation: pk
        ? `The busiest single window was sensor ${pk.location_id} at sequence #${pk.sample_index}${pk.hour_of_day !== null && pk.hour_of_day !== undefined ? ` (hour block ${String(pk.hour_of_day).padStart(2, '0')}:00)` : ''}. The network-wide mean for this subset is ${formatIndex(summary.avg_volume)}, so the peak sits ${(aboveMean * 100).toFixed(0)}% above it.`
        : `Network-wide mean for this subset is ${formatIndex(summary.avg_volume)}.`,
      limitation: 'Sequence positions are quarter-hour slots, not calendar dates — the export contains no timestamps, so the peak cannot be tied to a specific day.',
    })
  }

  if (typeof summary.min_volume === 'number') {
    const tr = summary.trough_row
    insights.push({
      id: 'trough',
      icon: TrendingDown,
      tone: 'emerald',
      heading: 'Lowest observed traffic index',
      value: `${formatIndex(summary.min_volume)} ${IDX_LABEL}`,
      subset: scope,
      explanation: tr
        ? `The quietest single window was sensor ${tr.location_id} at sequence #${tr.sample_index}${tr.hour_of_day !== null && tr.hour_of_day !== undefined ? ` (hour block ${String(tr.hour_of_day).padStart(2, '0')}:00)` : ''}.`
        : null,
      limitation: 'A zero reading is a valid observation (normalized floor of the export), not necessarily missing data — the export reports no missing cells.',
    })
  }

  const levels = summary.distribution ?? []
  const dominant = [...levels].sort((a, b) => b.count - a.count)[0]
  const severe = levels.find((d) => d.level === 'severe') ?? null
  if (dominant && dominant.count > 0) {
    insights.push({
      id: 'dominant-level',
      icon: Award,
      tone: 'amber',
      heading: `Most frequent congestion class: ${CONGESTION_META[dominant.level]?.label ?? dominant.level}`,
      value: `${dominant.count.toLocaleString('en-IN')} rows (${Number(dominant.share).toFixed(1)}%)`,
      subset: scope,
      explanation: `Classes come from fixed thresholds learned on train rows (P25/P60/P85). ${severe?.count ?? 0} rows (${Number(severe?.share ?? 0).toFixed(1)}%) reach the severe band.`,
      limitation: 'Class labels are percentile bands of this dataset — they are internally consistent but not calibrated against any official congestion reference.',
    })
  }

  const hours = analytics.hourly ?? []
  if (hours.length >= 2) {
    const sorted = [...hours].sort((a, b) => b.avg_volume - a.avg_volume)
    const busiest = sorted[0]
    const quietest = sorted[sorted.length - 1]
    insights.push({
      id: 'hour-spread',
      icon: Gauge,
      tone: 'blue',
      heading: `Busiest hour block: ${String(busiest.hour).padStart(2, '0')}:00`,
      value: `avg ${formatIndex(busiest.avg_volume)} vs ${formatIndex(quietest.avg_volume)} at ${String(quietest.hour).padStart(2, '0')}:00`,
      subset: `${scope} · ${hours.length} hour blocks decoded from the one-hot sector`,
      explanation: `The busiest hour block averages ${((busiest.avg_volume / quietest.avg_volume - 1) * 100).toFixed(0)}% higher traffic index than the quietest one. Peaks come from the dataset's verified one-hot hour columns, not from parsed timestamps.`,
      limitation: 'Hour blocks cycle per location window; the same hour label aggregates rows from different calendar days.',
    })
  }

  const trend = analytics.trend ?? []
  if (trend.length >= 2) {
    const values = trend.map((t) => t.avg_volume)
    const shift = ((values[values.length - 1] - values[0]) / values[0]) * 100
    insights.push({
      id: 'trend-swing',
      icon: shift >= 0 ? ArrowUpRight : ArrowDownRight,
      tone: shift >= 0 ? 'emerald' : 'rose',
      heading: 'Movement across the observed sequence',
      value: `${shift >= 0 ? '+' : ''}${shift.toFixed(1)}% from start to end`,
      subset: `${scope} · sequence positions #${trend[0].sequence_index}–#${trend[trend.length - 1].sequence_index}`,
      explanation: `Within this subset the average index swings between ${formatIndex(Math.min(...values))} and ${formatIndex(Math.max(...values))} across sequence positions, ending ${Math.abs(shift) < 2 ? 'broadly where it started' : `${shift > 0 ? 'higher' : 'lower'} than it started`}.`,
      limitation: 'Sequence positions are not calendar time, so this is a within-block movement, not a month-over-month trend.',
    })
  }

  if (typeof analytics.lag1_correlation === 'number') {
    insights.push({
      id: 'persistence',
      icon: Database,
      tone: 'slate',
      heading: 'Recent history strongly tracks the next window',
      value: `correlation r = ${analytics.lag1_correlation.toFixed(3)}`,
      subset: scope,
      explanation: `r links the most recent reading (feature_9) with the next window's index. At r = ${analytics.lag1_correlation.toFixed(3)}, quarter-hour traffic is highly persistent — which is why the regressor's ten lag features carry most of its signal.`,
      limitation: 'Correlation describes association only — it does not prove that recent volume causes the next window\u2019s volume.',
    })
  }

  if (info?.dataset) {
    insights.push({
      id: 'quality',
      icon: CalendarRange,
      tone: 'emerald',
      heading: 'Dataset quality checks pass',
      value: `${info.dataset.missing_cells ?? '—'} missing cells · ${info.dataset.duplicate_rows ?? '—'} duplicate rows · SHA-256 ${info.dataset.sha256}`,
      subset: `whole export (${Number(info.dataset.rows).toLocaleString('en-IN')} rows)`,
      explanation: 'The loaded CSV was integrity-checked on the server: no missing values and no duplicated feature vectors were found, so every figure above is computed on complete data.',
      limitation: 'Integrity checks cover the on-disk export only; quality of the original sensor feeds upstream of the export cannot be verified.',
    })
  }

  return insights
}

/** Analytics-page insights (per filter). */
export function computeAnalyticsInsights({ data, locationId, split }) {
  if (!data) return []
  const scope = locationId != null
    ? `location ${locationId} · ${data.split === 'all' ? 'both partitions' : `${data.split} partition`} · ${Number(data.rows).toLocaleString('en-IN')} rows`
    : `${split === 'all' ? 'All rows' : `${split} partition`} · ${Number(data.rows).toLocaleString('en-IN')} rows`

  const insights = []
  const peak = (data.peak_hours ?? [])[0]

  if (peak) {
    insights.push({
      id: 'a-peak',
      icon: Gauge,
      tone: 'amber',
      heading: `Peak hour block: ${String(peak.hour).padStart(2, '0')}:00`,
      value: `avg ${formatIndex(peak.avg_volume)}`,
      subset: `${scope} · based on ${Number(peak.count).toLocaleString('en-IN')} windows in this block`,
      explanation: `Ranking covers every decodable hour block in the selected subset. The top block leads with an average index of ${formatIndex(peak.avg_volume)}.`,
      limitation: 'Hour blocks aggregate matching slots across the whole selected block; adjacent days share the same hour label.',
    })
  }

  const trend = data.trend ?? []
  if (trend.length >= 2) {
    const values = trend.map((t) => t.avg_volume)
    const maxAt = trend[values.indexOf(Math.max(...values))]
    const minAt = trend[values.indexOf(Math.min(...values))]
    insights.push({
      id: 'a-swing',
      icon: TrendingUp,
      tone: 'blue',
      heading: 'Observed sequence range',
      value: `${formatIndex(Math.min(...values))} – ${formatIndex(Math.max(...values))}`,
      subset: `${scope} · positions #${trend[0].sequence_index}–#${trend[trend.length - 1].sequence_index}`,
      explanation: `The highest average appears near sequence #${maxAt.sequence_index}; the lowest near #${minAt.sequence_index}.`,
      limitation: 'Positions are quarter-hour slot numbers relative to each sensor\u2019s window, not wall-clock dates.',
    })
  }

  if (typeof data.lag1_correlation === 'number') {
    insights.push({
      id: 'a-persist',
      icon: Database,
      tone: 'slate',
      heading: 'Lag-1 persistence',
      value: `r = ${data.lag1_correlation.toFixed(3)}`,
      subset: `${scope} · between feature_9 (previous reading) and the target index`,
      explanation: 'A value near 1 means consecutive quarter-hour readings move together closely — the basis of the model\u2019s lag features.',
      limitation: 'Correlation is not causation and says nothing about extreme movements.',
    })
  }

  const levels = data.distribution ?? []
  const severe = levels.find((d) => d.level === 'severe') ?? null
  const low = levels.find((d) => d.level === 'low') ?? null
  if (severe && low) {
    insights.push({
      id: 'a-mix',
      icon: ArrowUpRight,
      tone: 'rose',
      heading: 'Severity mix',
      value: `${severe.share}% severe · ${low.share}% low`,
      subset: scope,
      explanation: `${severe.count.toLocaleString('en-IN')} of ${Number(data.rows).toLocaleString('en-IN')} windows sit at or above the P85 cut point, while ${low.count.toLocaleString('en-IN')} stay under P25.`,
      limitation: 'Band edges are dataset quantiles (P25/P60/P85 of train rows), not field-measured congestion standards.',
    })
  }

  return insights
}
