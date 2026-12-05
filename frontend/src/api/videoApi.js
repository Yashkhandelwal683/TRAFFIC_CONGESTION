const BASE = ''

export class VideoApiError extends Error {
  constructor(message, status, detail) {
    super(message)
    this.name = 'VideoApiError'
    this.status = status
    this.detail = detail
  }
}

async function request(path, options = {}) {
  let response
  try {
    response = await fetch(`${BASE}${path}`, options)
  } catch (error) {
    throw new VideoApiError(
      'Camera backend is unreachable. Is the FastAPI server running on port 8000?',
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
    throw new VideoApiError(detail || `Request failed (${response.status})`, response.status, detail)
  }
  return response.json()
}

export const getVisionStatus = () => request('/api/vision/status')

export const detectImage = (file, confidence = 0.35) => {
  const form = new FormData()
  form.append('file', file)
  form.append('confidence', String(confidence))
  return request('/api/vision/detect', { method: 'POST', body: form })
}

export const uploadVideo = (file, options = {}) => {
  const form = new FormData()
  form.append('file', file)
  form.append('road_id', options.roadId ?? 'road-1')
  form.append('lane_count', String(options.laneCount ?? 3))
  form.append('line_orientation', options.lineOrientation ?? 'horizontal')
  form.append('line_position', String(options.linePosition ?? 0.5))
  form.append('capacity_per_interval', String(options.capacityPerInterval ?? 120))
  form.append('interval_seconds', String(options.intervalSeconds ?? 60))
  form.append('frame_stride', String(options.frameStride ?? 1))
  form.append('process', String(options.process ?? true))
  return request('/api/video/upload', { method: 'POST', body: form })
}

export const listVideoJobs = ({ status = null, limit = 30, offset = 0 } = {}) => {
  const params = new URLSearchParams({ limit: String(limit), offset: String(offset) })
  if (status) params.set('status', status)
  return request(`/api/video/jobs?${params.toString()}`)
}

export const getVideoJob = (jobId) => request(`/api/video/status/${jobId}`)

export const getVideoResult = (jobId) => request(`/api/video/${jobId}/result`)

export const reprocessVideo = (jobId) => request(`/api/video/${jobId}/reprocess`, { method: 'POST' })

export const deleteVideo = (jobId) => request(`/api/video/${jobId}`, { method: 'DELETE' })

export const getTrafficCurrent = (roadId) =>
  request(`/api/traffic/current?road_id=${encodeURIComponent(roadId)}`)

export const getObservationForecast = ({ roadId, horizon = 3, jobId = null }) => {
  const params = new URLSearchParams({ road_id: roadId, horizon: String(horizon) })
  if (jobId) params.set('job_id', String(jobId))
  return request(`/api/forecast?${params.toString()}`)
}

export const simulateSignal = (payload) =>
  request('/api/signal/simulate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })

export const previewUrl = (jobId) => `/api/video/${jobId}/preview`
export const outputUrl = (jobId) => `/api/video/${jobId}/output`
