import { Fragment, useEffect, useMemo, useState } from 'react'
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsUpDown,
  ChevronUp,
} from 'lucide-react'
import { formatNumber, sortRecords } from '../../utils/analytics'
import EmptyState from '../common/EmptyState'

function pageItems(current, totalPages) {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1)
  }

  const items = [1]
  const start = Math.max(2, current - 1)
  const end = Math.min(totalPages - 1, current + 1)

  if (start > 2) items.push('start-ellipsis')
  for (let page = start; page <= end; page += 1) items.push(page)
  if (end < totalPages - 1) items.push('end-ellipsis')
  items.push(totalPages)

  return items
}

export default function DataTable({
  columns,
  data,
  initialPageSize = 10,
  pageSizeOptions = [10, 25, 50, 100],
  initialSort = { key: 'timestamp', direction: 'desc' },
  rowKey = 'id',
  resetKey = '',
  emptyMessage = 'No records match the current filters.',
  showPagination = true,
  showPageSize = true,
  caption = 'Traffic observations',
  expandableRow = null,
}) {
  const [sort, setSort] = useState(initialSort)
  const [pageSize, setPageSize] = useState(initialPageSize)
  const [page, setPage] = useState(1)
  const [expanded, setExpanded] = useState(() => new Set())

  const sorted = useMemo(
    () => sortRecords(data, sort.key, sort.direction),
    [data, sort]
  )

  const total = sorted.length
  const totalPages = Math.max(1, Math.ceil(total / pageSize))

  useEffect(() => {
    setPage(1)
  }, [resetKey, data.length, pageSize])

  useEffect(() => {
    if (page > totalPages) setPage(totalPages)
  }, [page, totalPages])

  const startIndex = (page - 1) * pageSize
  const rows = showPagination ? sorted.slice(startIndex, startIndex + pageSize) : sorted
  const startRow = total === 0 ? 0 : startIndex + 1
  const endRow = Math.min(startIndex + pageSize, total)

  useEffect(() => {
    setExpanded(new Set())
  }, [data, sort, pageSize])

  function toggleRow(key) {
    setExpanded((current) => {
      const next = new Set(current)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  function handleSort(key) {
    setSort((current) =>
      current.key === key
        ? { key, direction: current.direction === 'asc' ? 'desc' : 'asc' }
        : { key, direction: 'asc' }
    )
  }

  if (!data.length) {
    return <EmptyState description={emptyMessage} />
  }

  return (
    <div>
      <div className="overflow-x-auto scrollbar-thin">
        <table className="min-w-full divide-y divide-line">
          <caption className="sr-only">{caption}</caption>
          <thead className="sticky top-0 z-10 bg-elevated">
            <tr>
              {expandableRow ? (
                <th scope="col" aria-label="Expand row" className="w-8 px-3 py-2.5" />
              ) : null}
              {columns.map((column) => {
                const isSorted = sort.key === column.key
                const SortIcon = isSorted
                  ? sort.direction === 'asc'
                    ? ChevronUp
                    : ChevronDown
                  : ChevronsUpDown

                return (
                  <th
                    key={column.key}
                    scope="col"
                    aria-sort={
                      isSorted ? (sort.direction === 'asc' ? 'ascending' : 'descending') : 'none'
                    }
                    className={`whitespace-nowrap px-4 py-2.5 text-left text-[10px] font-semibold uppercase tracking-[0.12em] text-muted ${
                      column.align === 'right' ? 'text-right' : ''
                    }`}
                  >
                    {column.sortable === false ? (
                      column.header
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleSort(column.key)}
                        className={`inline-flex items-center gap-1 rounded transition-colors hover:text-ink ${
                          column.align === 'right' ? 'flex-row-reverse' : ''
                        }`}
                      >
                        {column.header}
                        <SortIcon size={12} aria-hidden="true" />
                      </button>
                    )}
                  </th>
                )
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-line/70">
            {rows.map((row, index) => {
              const key = row[rowKey] ?? `row-${index}`
              const isExpanded = expanded.has(key)
              return (
                <Fragment key={key}>
                  <tr
                    className={`transition-colors hover:bg-elevated/60 ${
                      isExpanded ? 'bg-accent-soft/50' : ''
                    }`}
                  >
                    {expandableRow ? (
                      <td className="table-cell w-8 !py-2.5 !pl-3">
                        <button
                          type="button"
                          onClick={() => toggleRow(key)}
                          aria-expanded={isExpanded}
                          aria-label={isExpanded ? 'Collapse row details' : 'Expand row details'}
                          className="rounded p-0.5 text-muted transition-colors hover:bg-elevated hover:text-ink"
                        >
                          <ChevronDown
                            size={15}
                            aria-hidden="true"
                            className={`transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                          />
                        </button>
                      </td>
                    ) : null}
                    {columns.map((column) => (
                      <td
                        key={column.key}
                        className={`table-cell !py-2.5 text-slate-600 dark:text-slate-300 ${
                          column.align === 'right' ? 'text-right' : ''
                        } ${column.className ?? ''}`}
                      >
                        {column.render ? column.render(row) : (row[column.key] ?? '—')}
                      </td>
                    ))}
                  </tr>
                  {isExpanded ? (
                    <tr className="bg-elevated/40">
                      <td colSpan={columns.length + 1} className="px-3 py-1">
                        {expandableRow(row)}
                      </td>
                    </tr>
                  ) : null}
                </Fragment>
              )
            })}
          </tbody>
        </table>
      </div>

      {showPagination ? (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-2.5">
          <p className="text-xs text-muted">
            Showing <span className="font-medium text-ink">{startRow}</span>
            –<span className="font-medium text-ink">{endRow}</span> of{' '}
            <span className="font-medium text-ink">{formatNumber(total)}</span>
          </p>

          <div className="flex flex-wrap items-center gap-3">
            {showPageSize ? (
              <label className="flex items-center gap-2 text-xs text-muted">
                Rows
                <select
                  className="input !h-8 w-auto !py-0 pr-7 text-xs"
                  value={pageSize}
                  onChange={(event) => setPageSize(Number(event.target.value))}
                >
                  {pageSizeOptions.map((size) => (
                    <option key={size} value={size}>
                      {size}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}

            <nav className="flex items-center gap-0.5" aria-label="Table pagination">
              <button
                type="button"
                className="btn-ghost !h-8 !w-8 !px-0"
                onClick={() => setPage((current) => Math.max(1, current - 1))}
                disabled={page === 1}
                aria-label="Previous page"
              >
                <ChevronLeft size={15} aria-hidden="true" />
              </button>

              {pageItems(page, totalPages).map((item) =>
                typeof item === 'string' ? (
                  <span key={item} className="px-1 text-xs text-muted" aria-hidden="true">
                    …
                  </span>
                ) : (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setPage(item)}
                    aria-current={item === page ? 'page' : undefined}
                    aria-label={`Page ${item}`}
                    className={`min-w-[30px] rounded-md px-2 py-1 text-xs font-semibold tabular-nums transition-colors ${
                      item === page
                        ? 'bg-ink text-surface'
                        : 'text-muted hover:bg-elevated hover:text-ink'
                    }`}
                  >
                    {item}
                  </button>
                )
              )}

              <button
                type="button"
                className="btn-ghost !h-8 !w-8 !px-0"
                onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
                disabled={page === totalPages}
                aria-label="Next page"
              >
                <ChevronRight size={15} aria-hidden="true" />
              </button>
            </nav>
          </div>
        </div>
      ) : null}
    </div>
  )
}
