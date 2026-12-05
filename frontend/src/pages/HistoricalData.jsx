import { useEffect, useMemo, useState } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  FilterX,
  Info,
  RefreshCw,
  Search,
  TableProperties,
} from 'lucide-react'

import Card, { CardHeader } from '../components/common/Card'
import EmptyState from '../components/common/EmptyState'
import Button from '../components/common/Button'
import KeyTerm from '../components/common/KeyTerm'
import DataTable from '../components/tables/DataTable'
import { CongestionBadge } from '../components/common/Badge'
import Notice from '../components/common/Notice'
import PageHeader from '../components/common/PageHeader'
import useApi from '../hooks/useApi'
import { getMlHistory, getMlInfo } from '../api/mlApi'
import { formatIndex, hourLabel } from '../utils/analytics'
import { CONGESTION_META, CONGESTION_ORDER } from '../utils/constants'

const LOCATION_LIST = Array.from({ length: 36 }, (_, id) => ({
  id,
  label: `Location ${id}`,
}))

const chipBase = 'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors'
const chipActive = 'border-ink bg-ink text-surface'
const chipIdle = 'border-line text-muted hover:border-line-strong hover:text-ink'

export default function HistoricalData() {
  const infoState = useApi(() => getMlInfo(), [])
  const [split, setSplit] = useState('test')
  const [locationId, setLocationId] = useState('all')
  const [level, setLevel] = useState(null)
  const [order, setOrder] = useState('desc')
  const [sort, setSort] = useState('sample_index')
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState(null)
  const [pageSize, setPageSize] = useState(100)
  const [page, setPage] = useState(1)

  useEffect(() => {
    const handle = setTimeout(() => {
      const query = searchInput.trim()
      setSearch(query.length >= 2 ? query : null)
      setPage(1)
    }, 350)
    return () => clearTimeout(handle)
  }, [searchInput])

  const { data, error, loading, refetch } = useApi(
    () =>
      getMlHistory({
        split,
        locationId: locationId === 'all' ? null : locationId,
        level,
        order,
        sort,
        search,
        limit: pageSize,
        offset: (page - 1) * pageSize,
      }),
    [split, locationId, level, order, sort, search, pageSize, page]
  )

  function resetFilters() {
    setSearchInput('')
    setSearch(null)
    setSplit('test')
    setLocationId('all')
    setLevel(null)
    setOrder('desc')
    setSort('sample_index')
    setPage(1)
  }

  const change = (setter) => (value) => {
    setter(value)
    setPage(1)
  }

  if (error) {
    return (
      <div className="space-y-5">
        <HistoryHeader quality={infoState.data?.dataset} />
        <Notice
          tone="danger"
          title="Records unavailable"
          action={
            <Button variant="secondary" onClick={refetch} className="!h-8 text-xs">
              <RefreshCw size={13} aria-hidden="true" />
              Retry
            </Button>
          }
        >
          {error.message ?? 'The records API did not respond.'}
        </Notice>
      </div>
    )
  }

  const rows = data?.rows ?? []
  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  const stats = data?.stats ?? null
  const quality = infoState.data?.dataset ?? null
  const thresholds = data?.stats && infoState.data?.thresholds ? infoState.data.thresholds : null
  const startRow = total === 0 ? 0 : (page - 1) * pageSize + 1
  const endRow = Math.min(page * pageSize, total)

  const hasFilters =
    split !== 'test' ||
    locationId !== 'all' ||
    level !== null ||
    Boolean(search) ||
    sort !== 'sample_index' ||
    order !== 'desc'

  return (
    <div className="space-y-5">
      <HistoryHeader quality={quality} />

      <Card className="p-3">
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
            <div className="relative min-w-0 flex-1">
              <Search
                size={14}
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
              />
              <label className="sr-only" htmlFor="history-search">
                Search rows
              </label>
              <input
                id="history-search"
                type="search"
                className="input !h-9 pl-8 text-xs"
                placeholder="Search location, sequence, partition, class or index…"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                className="input !h-9 w-auto !py-0 text-xs font-medium"
                aria-label="Partition"
                value={split}
                onChange={(event) => change(setSplit)(event.target.value)}
              >
                <option value="all">All partitions</option>
                <option value="train">Train partition</option>
                <option value="test">Test partition</option>
              </select>
              <select
                className="input !h-9 w-auto !py-0 text-xs font-medium"
                aria-label="Sensor location"
                value={locationId}
                onChange={(event) =>
                  change(setLocationId)(
                    event.target.value === 'all' ? 'all' : Number(event.target.value)
                  )
                }
              >
                <option value="all">All locations</option>
                {LOCATION_LIST.map((location) => (
                  <option key={location.id} value={location.id}>
                    {location.label}
                  </option>
                ))}
              </select>
              <select
                className="input !h-9 w-auto !py-0 text-xs font-medium"
                aria-label="Sort rows by"
                value={sort}
                onChange={(event) => change(setSort)(event.target.value)}
              >
                <option value="sample_index">Sequence</option>
                <option value="volume">Traffic index</option>
                <option value="location_id">Sensor</option>
                <option value="split">Partition</option>
              </select>
              <select
                className="input !h-9 w-auto !py-0 text-xs font-medium"
                aria-label="Sort direction"
                value={order}
                onChange={(event) => change(setOrder)(event.target.value)}
              >
                <option value="desc">Descending</option>
                <option value="asc">Ascending</option>
              </select>
              <Button variant="ghost" onClick={resetFilters} className="!h-9 !px-2.5 text-xs">
                <FilterX size={13} aria-hidden="true" />
                Reset
              </Button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="mr-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
              Congestion
            </span>
            <button
              type="button"
              onClick={() => change(setLevel)(null)}
              className={`${chipBase} ${level === null ? chipActive : chipIdle}`}
            >
              All
            </button>
            {CONGESTION_ORDER.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => change(setLevel)(item)}
                className={`${chipBase} ${level === item ? chipActive : chipIdle}`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${CONGESTION_META[item].dot}`} aria-hidden="true" />
                {CONGESTION_META[item].label}
              </button>
            ))}
            <span className="ml-auto text-xs text-muted">
              <span className="font-semibold tabular-nums text-ink">{total.toLocaleString('en-IN')}</span>{' '}
              matching rows
            </span>
          </div>
        </div>
      </Card>

      {loading && rows.length === 0 ? (
        <Card className="p-6">
          <p className="text-sm text-muted">Loading observations…</p>
        </Card>
      ) : rows.length === 0 ? (
        <EmptyState
          title="No rows match these filters"
          description="Clear the search or widen the partition, location and congestion filters."
          action={
            <Button variant="secondary" onClick={resetFilters}>
              <FilterX size={15} aria-hidden="true" /> Reset filters
            </Button>
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="flex flex-wrap items-start justify-between gap-3 px-5 pb-1 pt-5">
            <CardHeader
              title="Observations"
              subtitle={
                <>
                  {rows.length} rows on this page. Each row is one 15-minute window at one sensor.
                </>
              }
            />
            {loading ? (
              <span className="inline-flex items-center gap-1.5 text-[11px] text-muted">
                <RefreshCw size={12} className="animate-spin" aria-hidden="true" />
                Updating
              </span>
            ) : null}
          </div>

          <div className="px-5 pb-2">
            <p className="flex items-center gap-1.5 text-[11px] text-muted">
              <TableProperties size={12} aria-hidden="true" />
              Sequence numbers repeat across locations; the location + sequence pair identifies an
              observation. <KeyTerm term="sequence window">Why?</KeyTerm>
            </p>
          </div>

          <div className={loading ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
            <RowDetailTable rows={rows} thresholds={thresholds} />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-3 text-xs text-muted">
            <span>
              Showing <span className="font-medium text-ink">{startRow}</span>–
              <span className="font-medium text-ink">{endRow}</span> of{' '}
              <span className="font-medium text-ink">{total.toLocaleString('en-IN')}</span>
            </span>

            <div className="flex items-center gap-3">
              <label className="flex items-center gap-2">
                Rows
                <select
                  className="input !h-8 w-auto !py-0 pr-7 text-xs"
                  value={pageSize}
                  onChange={(event) => {
                    setPageSize(Number(event.target.value))
                    setPage(1)
                  }}
                >
                  {[50, 100, 200].map((size) => (
                    <option key={size} value={size}>
                      {size}
                    </option>
                  ))}
                </select>
              </label>

              <div className="flex items-center gap-1">
                <Button
                  variant="ghost"
                  onClick={() => setPage((current) => Math.max(1, current - 1))}
                  disabled={loading || page === 1}
                  className="!h-8 !w-8 !px-0"
                  aria-label="Previous page"
                >
                  <ChevronLeft size={15} aria-hidden="true" />
                </Button>
                <span className="min-w-[5.5rem] text-center tabular-nums">
                  Page {page} / {totalPages}
                </span>
                <Button
                  variant="ghost"
                  onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
                  disabled={loading || page >= totalPages}
                  className="!h-8 !w-8 !px-0"
                  aria-label="Next page"
                >
                  <ChevronRight size={15} aria-hidden="true" />
                </Button>
              </div>
            </div>
          </div>
        </Card>
      )}

      {stats && stats.rows > 0 ? (
        <SubsetStats stats={stats} thresholds={thresholds} setLevel={change(setLevel)} />
      ) : null}

      {hasFilters ? (
        <p className="px-1 text-[11px] text-muted">
          Filters are active. Regression rows are served directly from the dataset; nothing is
          sampled or synthesized in the browser.
        </p>
      ) : null}
    </div>
  )
}

function HistoryHeader({ quality }) {
  return (
    <PageHeader
      eyebrow="Evidence"
      title="Historical records"
      description="Search and inspect every 15-minute observation. Filtering, sorting and paging all run server-side against the real dataset."
      actions={
        quality ? (
          <span
            className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 py-1 text-[11px] font-medium text-muted"
            title={`SHA-256 ${quality.sha256}`}
          >
            <Info size={12} aria-hidden="true" />
            {quality.missing_cells} missing · {quality.duplicate_rows} duplicate
          </span>
        ) : undefined
      }
    />
  )
}

function SubsetStats({ stats, thresholds, setLevel }) {
  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="section-title">Filtered subset statistics</h2>
          <p className="mt-1 text-xs text-muted">
            Computed over all {stats.rows.toLocaleString('en-IN')} matching rows, not only this page.
          </p>
        </div>
        {thresholds ? (
          <span className="text-[10px] text-muted">
            Bands: low &lt; {formatIndex(thresholds.moderate, 3)} · severe ≥{' '}
            {formatIndex(thresholds.severe, 3)}
          </span>
        ) : null}
      </div>

      <dl className="mt-4 grid gap-2 sm:grid-cols-3 xl:grid-cols-6">
        {[
          ['Rows', stats.rows.toLocaleString('en-IN')],
          ['Mean', formatIndex(stats.avg_volume, 4)],
          ['Median', formatIndex(stats.median_volume, 4)],
          ['Min', formatIndex(stats.min_volume, 4)],
          ['Max', formatIndex(stats.max_volume, 4)],
          ['Std', formatIndex(stats.std_volume, 4)],
        ].map(([label, value]) => (
          <div key={label} className="rounded-control border border-line px-3 py-2.5">
            <dt className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">{label}</dt>
            <dd className="metric-value mt-1 text-sm">{value}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-3 grid gap-2 sm:grid-cols-4">
        {(stats.distribution ?? []).map((item) => (
          <button
            key={item.level}
            type="button"
            onClick={() => setLevel(item.level)}
            className="rounded-control border border-line px-3 py-2 text-left transition-colors hover:border-line-strong hover:bg-elevated/50"
            title={`Filter table to ${item.level} rows`}
          >
            <span className="flex items-center gap-1.5 text-xs font-medium capitalize text-ink">
              <span
                className={`h-1.5 w-1.5 rounded-full ${CONGESTION_META[item.level]?.dot ?? 'bg-slate-400'}`}
                aria-hidden="true"
              />
              {item.level}
            </span>
            <span className="mt-0.5 block text-[11px] text-muted">
              {item.count.toLocaleString('en-IN')} rows · {item.share}%
            </span>
          </button>
        ))}
      </div>
    </Card>
  )
}

function RowDetailTable({ rows, thresholds }) {
  return (
    <DataTable
      expandableRow={(row) => <RowDetail row={row} thresholds={thresholds} />}
      columns={[
        {
          key: 'location_id',
          header: 'Sensor',
          render: (row) => <span className="font-medium text-ink">Location {row.location_id}</span>,
        },
        {
          key: 'sample_index',
          header: 'Sequence',
          render: (row) => <span className="tabular-nums">#{row.sample_index}</span>,
        },
        {
          key: 'split',
          header: 'Partition',
          render: (row) => <span className="capitalize text-muted">{row.split}</span>,
        },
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
          sortValue: (row) => Number(row.volume),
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
      ]}
      data={rows}
      showPagination={false}
      showPageSize={false}
      caption="Historical traffic observations from the dataset"
    />
  )
}

function RowDetail({ row, thresholds }) {
  const lags = row.lags ?? []
  return (
    <div className="rounded-control bg-elevated/50 p-4 text-xs">
      <div className="grid gap-4 lg:grid-cols-2">
        <div>
          <p className="font-semibold text-ink">This window</p>
          <ul className="mt-2 space-y-1 text-muted">
            <li>Sensor: location {row.location_id}</li>
            <li>
              Position: sequence #{row.sample_index} in the {row.split} block
            </li>
            <li>Hour block: {hourLabel(row.hour_of_day)} (decoded from one-hot)</li>
            <li>Traffic index: {formatIndex(row.volume, 6)}</li>
            <li>
              Class: {row.congestion_label}
              {thresholds ? ` · severe cut ${formatIndex(thresholds.severe, 6)}` : ''}
            </li>
          </ul>
        </div>
        <div>
          <p className="font-semibold text-ink">Recent history (lags)</p>
          <ul className="mt-2 space-y-1 text-muted">
            <li>
              Previous reading (−15 min):{' '}
              {lags.length ? formatIndex(lags[9], 6) : formatIndex(row.lag_1, 6)}
            </li>
            <li>Oldest used (−150 min): {lags.length ? formatIndex(lags[0], 6) : '—'}</li>
            <li>Mean of the 10 lags: {formatIndex(row.lags_mean, 6)}</li>
            <li>
              <KeyTerm term="lag">Lags</KeyTerm> are the model's strongest context.
            </li>
          </ul>
        </div>
      </div>
    </div>
  )
}
