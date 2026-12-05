import { CONGESTION_META, CONGESTION_ORDER } from './constants'

const numberFormatter = new Intl.NumberFormat('en-IN')

export function formatNumber(value, options = {}) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return '—'
  const numeric = Number(value)
  return numberFormatter.format(numeric, options)
}

export function sortRecords(data, key, direction = 'asc') {
  if (!key) return [...(data ?? [])]
  const factor = direction === 'desc' ? -1 : 1
  return [...(data ?? [])].sort((a, b) => {
    const left = a[key]
    const right = b[key]
    if (typeof left === 'number' && typeof right === 'number') return (left - right) * factor
    return String(left ?? '').localeCompare(String(right ?? ''), 'en', { numeric: true }) * factor
  })
}

export function formatCompact(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return '—'
  const numeric = Number(value)
  if (Math.abs(numeric) >= 1000) {
    return new Intl.NumberFormat('en-IN', { notation: 'compact', maximumFractionDigits: 1 }).format(numeric)
  }
  return numeric.toFixed(numeric % 1 === 0 ? 0 : 2)
}

export function formatIndex(value, digits = 4) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return '—'
  return Number(value).toFixed(digits)
}

export function formatIndexCompact(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return '—'
  return Number(value).toFixed(2)
}

export function formatPercent(value, digits = 1) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return '—'
  return `${Number(value).toFixed(digits)}%`
}

export function hourLabel(hour) {
  if (hour === null || hour === undefined || hour < 0) return '—'
  const normalized = ((Number(hour) % 24) + 24) % 24
  const suffix = normalized < 12 ? 'AM' : 'PM'
  const display = normalized % 12 === 0 ? 12 : normalized % 12
  return `${display} ${suffix}`
}

export function hourTick(hour) {
  if (hour === null || hour === undefined || hour < 0) return '—'
  const normalized = ((Number(hour) % 24) + 24) % 24
  const suffix = normalized < 12 ? 'a' : 'p'
  const display = normalized % 12 === 0 ? 12 : normalized % 12
  return `${display}${suffix}`
}

export function sequenceTick(value) {
  return `#${Number(value)}`
}

export function congestionDistributionData(distribution) {
  return CONGESTION_ORDER.map((level) => {
    const match = distribution?.find((item) => item.level === level)
    return {
      level,
      label: CONGESTION_META[level].label,
      color: CONGESTION_META[level].hex,
      value: match?.count ?? 0,
      percentage: match?.share ?? 0,
    }
  })
}

export const indexUnit = 'traffic index (0–1)'
