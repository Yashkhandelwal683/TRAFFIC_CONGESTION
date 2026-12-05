const BASE = ''
const INFO_CACHE_KEY = Symbol('traffic-ml-info-cache')

let infoCache = null

export class ApiError extends Error {
  constructor(message, status, detail) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.detail = detail
  }
}

async function request(path, options = {}) {
  let response
  try {
    response = await fetch(path, {
      headers: { 'Content-Type': 'application/json' },
      ...options,
    })
  } catch (error) {
    throw new ApiError(
      'Traffic ML backend is unreachable. Is the FastAPI server running on port 8000?',
      0,
      error.message
    )
  }
  if (!response.ok) {
    let detail = ''
    try {
      const body = await response.json()
      detail = body?.detail ?? JSON.stringify(body)
    } catch {
      detail = await response.text().catch(() => '')
    }
    throw new ApiError(detail || `Request failed (${response.status})`, response.status, detail)
  }
  return response.json()
}

export const getMlInfo = async (force = false) => {
  if (!force && infoCache) return infoCache
  infoCache = await request('/api/ml/info')
  return infoCache
}

export const getMlSummary = (split) =>
  request(`/api/ml/summary?split=${encodeURIComponent(split)}`)

export const getMlAnalytics = ({ split, locationId } = {}) => {
  const params = new URLSearchParams({ split })
  if (locationId !== null && locationId !== undefined && locationId !== 'all') {
    params.set('location_id', String(locationId))
  }
  return request(`/api/ml/analytics?${params.toString()}`)
}

export const getMlHistory = ({
  split = 'all',
  locationId = null,
  level = null,
  order = 'desc',
  limit = 300,
  offset = 0,
  sort = 'sample_index',
  search = null,
} = {}) => {
  const params = new URLSearchParams({
    split,
    order,
    sort,
    limit: String(limit),
    offset: String(offset),
  })
  if (locationId !== null && locationId !== undefined) params.set('location_id', String(locationId))
  if (level) params.set('level', level)
  if (search) params.set('search', search)
  return request(`/api/ml/history?${params.toString()}`)
}

export const getMlSamples = ({ locationId, split, limit = 120, offset = 0 } = {}) =>
  request(
    `/api/ml/samples?location_id=${locationId}&split=${split}&limit=${limit}&offset=${offset}`
  )

export const getMlModelInfo = () => request('/api/ml/model-info')

export const predictFromSample = (payload) =>
  request('/api/ml/predict', {
    method: 'POST',
    body: JSON.stringify(payload),
  })

export { INFO_CACHE_KEY }
