import { useMemo, useState } from 'react'
import {
  BookOpenText,
  ChevronDown,
  Database,
  RefreshCw,
  Search,
  ShieldCheck,
} from 'lucide-react'

import Card, { CardHeader } from '../components/common/Card'
import EmptyState from '../components/common/EmptyState'
import Button from '../components/common/Button'
import KeyTerm from '../components/common/KeyTerm'
import Notice from '../components/common/Notice'
import PageHeader from '../components/common/PageHeader'
import StatCard from '../components/dashboard/StatCard'
import { CongestionBadge, Pill } from '../components/common/Badge'
import DataTable from '../components/tables/DataTable'
import useApi from '../hooks/useApi'
import { getMlInfo } from '../api/mlApi'
import { formatIndex, formatNumber, hourLabel } from '../utils/analytics'
import { CONGESTION_META, CONGESTION_ORDER } from '../utils/constants'

export default function DatasetOverview() {
  const { data, error, loading, refetch } = useApi(() => getMlInfo(), [])

  if (error) {
    return (
      <div className="space-y-5">
        <DatasetHeader />
        <Notice
          tone="danger"
          title="Dataset metadata unavailable"
          action={
            <Button variant="secondary" onClick={refetch} className="!h-8 text-xs">
              <RefreshCw size={13} aria-hidden="true" />
              Retry
            </Button>
          }
        >
          {error.message ?? 'The dataset metadata endpoint did not respond.'}
        </Notice>
      </div>
    )
  }

  if (loading || !data) {
    return (
      <div className="space-y-5">
        <DatasetHeader />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <Card key={index} className="h-32 animate-pulse bg-elevated" />
          ))}
        </div>
      </div>
    )
  }

  const info = data
  const thresholds = info.thresholds

  return (
    <div className="space-y-5">
      <DatasetHeader quality={info.dataset} />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Dataset shape"
          value={`${formatNumber(info.dataset.rows)} × ${info.dataset.columns}`}
          hint={`${formatNumber(info.dataset.locations)} sensors · one row per 15-minute window.`}
          icon={Database}
          tone="blue"
        />
        <StatCard
          label="Data quality"
          value={`${info.dataset.missing_cells} missing`}
          hint={`${info.dataset.duplicate_rows} duplicate rows · SHA-256 verified on load.`}
          icon={ShieldCheck}
          tone="emerald"
        />
        <StatCard
          label="Train coverage"
          value={info.period?.train ? `${info.period.train.days_per_location} days` : '—'}
          hint={
            info.period?.train
              ? `${formatNumber(info.period.train.slots_per_location)} quarter-hours per sensor · ${formatNumber(info.period.train.rows)} rows.`
              : undefined
          }
          icon={BookOpenText}
          tone="amber"
        />
        <StatCard
          label="Test coverage"
          value={info.period?.test ? `${info.period.test.days_per_location} days` : '—'}
          hint={
            info.period?.test
              ? `${formatNumber(info.period.test.slots_per_location)} quarter-hours per sensor · ${formatNumber(info.period.test.rows)} rows.`
              : undefined
          }
          icon={BookOpenText}
          tone="slate"
        />
      </div>

      <FeatureDictionary features={info.feature_dictionary ?? []} />

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <CardHeader
            title="Congestion thresholds"
            subtitle="Percentile cut points learned from train targets only (P25 / P60 / P85)."
          />
          <div className="mt-4 space-y-2">
            {CONGESTION_ORDER.map((level) => {
              const range =
                level === 'low'
                  ? `< ${formatIndex(thresholds?.moderate, 6)}`
                  : level === 'moderate'
                    ? `${formatIndex(thresholds?.moderate, 6)} – ${formatIndex(thresholds?.high, 6)}`
                    : level === 'high'
                      ? `${formatIndex(thresholds?.high, 6)} – ${formatIndex(thresholds?.severe, 6)}`
                      : `≥ ${formatIndex(thresholds?.severe, 6)}`
              return (
                <div
                  key={level}
                  className="flex items-center gap-2.5 rounded-control border border-line px-3 py-2 text-sm"
                >
                  <span className={`status-dot ${CONGESTION_META[level].dot}`} aria-hidden="true" />
                  <span className="font-medium text-ink">{CONGESTION_META[level].label}</span>
                  <span className="ml-auto text-[11px] tabular-nums text-muted">index {range}</span>
                </div>
              )
            })}
          </div>
          <p className="mt-3 text-[11px] leading-5 text-muted">
            The same cuts feed the API class labels, the history table and the model output. Test
            distribution is never used to choose them.
          </p>
        </Card>

        <Card className="p-5">
          <CardHeader
            title="Target statistics"
            subtitle="Traffic index of the next 15-minute batch · normalized 0–1."
          />
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {['train', 'test'].map((key) => (
              <div key={key} className="rounded-control border border-line p-3.5">
                <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
                  {key} partition
                </p>
                <dl className="mt-2 space-y-1 text-xs text-muted">
                  {[
                    ['Rows', formatNumber(info.target?.[key]?.n)],
                    ['Mean', formatIndex(info.target?.[key]?.mean, 4)],
                    ['Std', formatIndex(info.target?.[key]?.std, 4)],
                    ['Min', formatIndex(info.target?.[key]?.min, 4)],
                    ['Max', formatIndex(info.target?.[key]?.max, 4)],
                  ].map(([label, value]) => (
                    <div key={label} className="flex items-center justify-between gap-2">
                      <dt>{label}</dt>
                      <dd className="font-medium tabular-nums text-ink">{value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            ))}
          </div>
          <p className="mt-3 text-[11px] leading-5 text-muted">
            Test rows are untouched during training. Any gap between the partitions is a dataset
            property, not a model choice.
          </p>
        </Card>
      </div>

      <AdjacencySection graph={info.graph} />

      <Card className="overflow-hidden">
        <div className="px-5 pb-1 pt-5">
          <CardHeader
            title="Preview rows"
            subtitle="First dataset rows exactly as loaded from the CSV; derived columns are labelled."
          />
        </div>
        <DataTable
          columns={[
            {
              key: 'split',
              header: 'Partition',
              render: (row) => <span className="capitalize">{row.split}</span>,
            },
            { key: 'location_id', header: 'Sensor' },
            { key: 'sample_index', header: 'Sequence', render: (row) => `#${row.sample_index}` },
            {
              key: 'hour_of_day',
              header: 'Hour',
              render: (row) =>
                row.hour_of_day === null || row.hour_of_day === undefined
                  ? '—'
                  : hourLabel(row.hour_of_day),
            },
            {
              key: 'volume',
              header: 'Index',
              align: 'right',
              render: (row) => formatIndex(row.volume),
            },
            {
              key: 'congestion_level',
              header: 'State',
              sortable: false,
              render: (row) => <CongestionBadge level={row.congestion_level} />,
            },
            {
              key: 'feature_9',
              header: 'Lag −15 min',
              align: 'right',
              render: (row) => formatIndex(row.feature_9),
            },
          ]}
          data={info.preview_rows ?? []}
          initialSort={{ key: 'split', direction: 'asc' }}
          showPagination={false}
          showPageSize={false}
          caption="Preview of the first dataset rows"
        />
      </Card>
    </div>
  )
}

function DatasetHeader({ quality }) {
  return (
    <PageHeader
      eyebrow="Evidence"
      title="Dataset explorer"
      description="Identity, coverage, quality checks, column definitions and the SADG adjacency matrix behind every figure in the application."
      actions={
        quality ? (
          <span
            className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 py-1 text-[11px] font-medium text-muted"
            title={`SHA-256 ${quality.sha256}`}
          >
            <ShieldCheck size={12} aria-hidden="true" />
            Integrity verified
          </span>
        ) : undefined
      }
    />
  )
}

function FeatureDictionary({ features }) {
  const [query, setQuery] = useState('')
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return features
    return features.filter((feature) =>
      [feature.name, feature.meaning, feature.unit ?? '', ...feature.role]
        .join(' ')
        .toLowerCase()
        .includes(q)
    )
  }, [features, query])

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-col gap-3 px-5 pb-3 pt-5 lg:flex-row lg:items-start lg:justify-between">
        <CardHeader
          eyebrow="Reference"
          title="Feature dictionary"
          subtitle="Every column with its data type, unit, real example value, range and usage role."
        />
        <div className="w-full lg:w-72">
          <label className="sr-only" htmlFor="dict-search">
            Search dictionary
          </label>
          <div className="relative">
            <Search
              size={14}
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
            />
            <input
              id="dict-search"
              type="search"
              className="input !h-9 pl-8 text-xs"
              placeholder="Search column, unit or role…"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
        </div>
      </div>

      <div className="max-h-[520px] overflow-auto scrollbar-thin">
        <table className="min-w-full divide-y divide-line text-xs">
          <caption className="sr-only">Column dictionary derived from the dataset</caption>
          <thead className="sticky top-0 z-10 bg-elevated">
            <tr>
              {['Column', 'Meaning', 'Type', 'Unit', 'Example', 'Range', 'Used as'].map((head) => (
                <th
                  key={head}
                  scope="col"
                  className={`whitespace-nowrap px-3 py-2.5 text-left text-[10px] font-semibold uppercase tracking-[0.12em] text-muted ${
                    head === 'Example' || head === 'Range' ? 'text-right' : ''
                  }`}
                >
                  {head}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line/70">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={7}>
                  <EmptyState className="m-3" description={`No columns match "${query}".`} />
                </td>
              </tr>
            ) : (
              filtered.map((feature) => (
                <tr key={feature.name} className="hover:bg-elevated/50">
                  <td className="whitespace-nowrap px-3 py-2.5 font-mono font-medium text-ink">
                    {feature.name}
                  </td>
                  <td className="min-w-[15rem] px-3 py-2.5 text-muted">{feature.meaning}</td>
                  <td className="whitespace-nowrap px-3 py-2.5 font-mono text-muted">{feature.dtype}</td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-muted">{feature.unit ?? '—'}</td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-right tabular-nums text-muted">
                    {feature.example}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-right tabular-nums text-muted">
                    {feature.min != null ? `${formatIndex(feature.min, 3)}–${formatIndex(feature.max, 3)}` : '—'}
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="flex flex-wrap gap-1">
                      {feature.role.map((role) => (
                        <span
                          key={role}
                          className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                            role === 'target'
                              ? 'bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:text-blue-300'
                              : role === 'semantics not annotated'
                                ? 'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300'
                                : 'bg-elevated text-muted'
                          }`}
                        >
                          {role}
                        </span>
                      ))}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <p className="border-t border-line px-5 py-2.5 text-[11px] leading-5 text-muted">
        Types, example values and ranges are read from the DataFrame at server load time.
        <span className="hidden sm:inline"> `hour_of_day` is derived from the one-hot block; roles show what the pipeline actually consumes.</span>
      </p>
    </Card>
  )
}

function AdjacencySection({ graph }) {
  if (!graph) return null
  const edges = graph.edges_list ?? []

  return (
    <Card className="overflow-hidden">
      <details className="group/adj">
        <summary className="flex cursor-pointer select-none items-center gap-3 px-5 py-4">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-control border border-line bg-elevated text-muted">
            <Database size={16} aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="section-title">SADG adjacency matrix</p>
            <p className="mt-0.5 text-xs text-muted">
              {graph.edges} undirected edges across {graph.nodes} sensor nodes · display-only, never
              used by the regressor.
            </p>
          </div>
          <Pill className="hidden sm:inline-flex">Display-only</Pill>
          <ChevronDown
            size={16}
            aria-hidden="true"
            className="shrink-0 text-muted transition-transform group-open/adj:rotate-180"
          />
        </summary>

        <div className="grid gap-4 border-t border-line px-5 py-4 lg:grid-cols-5">
          <div className="lg:col-span-2">
            <p className="text-xs leading-6 text-muted">
              Each row is a <KeyTerm term="SADG">SADG</KeyTerm> sensor node. Cell (i, j) = 1 means
              sensors i and j are directly connected road nodes; 0 means no direct connection.
              The table is symmetric with an empty diagonal.
            </p>
            <div className="mt-3 space-y-2">
              <DataStateRow title="Loaded from disk" body={`${graph.edges} edges cached in memory at server start.`} />
              <DataStateRow
                tone="warning"
                title="Not used by the model"
                body="The regressor reads only the 48 flat feature columns. The adjacency table never enters training or inference."
              />
            </div>
          </div>

          <div className="lg:col-span-3">
            <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
              Connectivity matrix · fill = direct road link
            </p>
            <div className="overflow-x-auto rounded-control border border-line bg-elevated/40 p-3 scrollbar-thin">
              <MatrixTable nodes={graph.nodes} edges={edges} />
            </div>
            <p className="mt-2 text-[11px] text-muted">
              Average degree ≈ {((graph.edges * 2) / graph.nodes).toFixed(1)} neighbours per sensor.
            </p>
          </div>
        </div>
      </details>
    </Card>
  )
}

function DataStateRow({ tone = 'neutral', title, body }) {
  return (
    <div
      className={`rounded-control border px-3 py-2.5 text-[11px] leading-5 ${
        tone === 'warning'
          ? 'border-amber-200 bg-amber-50/60 text-amber-900 dark:border-amber-500/25 dark:bg-amber-500/10 dark:text-amber-100'
          : 'border-line bg-elevated/40 text-muted'
      }`}
    >
      <p className="font-semibold">{title}</p>
      <p className="mt-0.5 opacity-90">{body}</p>
    </div>
  )
}

function MatrixTable({ nodes, edges }) {
  const edgeSet = useMemo(() => {
    const set = new Set()
    for (const [i, j] of edges) {
      set.add(`${i}-${j}`)
      set.add(`${j}-${i}`)
    }
    return set
  }, [edges])

  const neighbours = useMemo(() => {
    const map = new Map()
    for (const [i, j] of edges) {
      map.set(i, (map.get(i) ?? 0) + 1)
      map.set(j, (map.get(j) ?? 0) + 1)
    }
    return map
  }, [edges])

  return (
    <table className="min-w-full border-separate border-spacing-0" role="grid" aria-label="Sensor adjacency matrix">
      <tbody>
        {Array.from({ length: nodes }, (_, i) => (
          <tr key={i}>
            <th
              scope="row"
              className="sticky left-0 z-10 bg-elevated pr-1 text-center text-[9px] font-semibold text-muted"
            >
              {i}
            </th>
            {Array.from({ length: nodes }, (_, j) => {
              const filled = edgeSet.has(`${i}-${j}`)
              return (
                <td key={j} className="p-[1.5px]">
                  <span
                    title={filled ? `Location ${i} ↔ ${j}` : undefined}
                    className={`block h-3 w-3.5 rounded-[2px] ${
                      i === j
                        ? 'bg-line-strong'
                        : filled
                          ? 'bg-blue-600'
                          : 'bg-surface ring-1 ring-line'
                    }`}
                    aria-hidden="true"
                  />
                </td>
              )
            })}
            <td className="pl-1.5 text-[9px] text-muted">{neighbours.get(i) ?? 0}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
