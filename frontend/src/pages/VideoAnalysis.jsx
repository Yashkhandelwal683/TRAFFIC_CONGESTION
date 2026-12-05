import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Activity,
  AlertTriangle,
  Camera,
  CheckCircle2,
  Film,
  Gauge,
  Loader2,
  Play,
  RefreshCw,
  Timer,
  Trash2,
  Upload,
} from 'lucide-react'

import Card, { CardHeader } from '../components/common/Card'
import Button from '../components/common/Button'
import { CongestionBadge, Pill } from '../components/common/Badge'
import EmptyState from '../components/common/EmptyState'
import Notice from '../components/common/Notice'
import PageHeader from '../components/common/PageHeader'
import SegmentedControl from '../components/common/SegmentedControl'
import DataTable from '../components/tables/DataTable'
import {
  deleteVideo,
  detectImage,
  getVideoJob,
  getVideoResult,
  getVisionStatus,
  listVideoJobs,
  previewUrl,
  reprocessVideo,
  uploadVideo,
} from '../api/videoApi'
import useApi from '../hooks/useApi'
import { formatNumber } from '../utils/analytics'

const STATUS_STYLE = {
  queued: 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/25 dark:bg-amber-500/10 dark:text-amber-300',
  processing: 'border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-500/25 dark:bg-blue-500/10 dark:text-blue-300',
  completed: 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/25 dark:bg-emerald-500/10 dark:text-emerald-300',
  failed: 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/25 dark:bg-rose-500/10 dark:text-rose-300',
}

const DEFAULT_OPTIONS = {
  roadId: 'road-1',
  laneCount: 3,
  lineOrientation: 'horizontal',
  linePosition: 0.5,
  capacityPerInterval: 120,
  intervalSeconds: 60,
  frameStride: 1,
}

function StatusPill({ status }) {
  const style = STATUS_STYLE[status] ?? STATUS_STYLE.queued
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-semibold capitalize ${style}`}>
      {status === 'processing' ? (
        <Loader2 size={10} className="animate-spin" aria-hidden="true" />
      ) : (
        <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
      )}
      {status ?? 'unknown'}
    </span>
  )
}

function Metric({ label, value, hint }) {
  return (
    <div className="rounded-control border border-line bg-elevated/40 p-3">
      <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">{label}</p>
      <p className="mt-1 text-xl font-semibold tabular-nums tracking-[-0.02em] text-ink">{value}</p>
      {hint ? <p className="mt-0.5 text-[11px] text-muted">{hint}</p> : null}
    </div>
  )
}

export default function VideoAnalysis() {
  const visionState = useApi(() => getVisionStatus())

  const [jobs, setJobs] = useState([])
  const [jobsLoading, setJobsLoading] = useState(true)
  const [jobsError, setJobsError] = useState(null)
  const [selectedId, setSelectedId] = useState(null)
  const [job, setJob] = useState(null)
  const [result, setResult] = useState(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailError, setDetailError] = useState(null)
  const [actionError, setActionError] = useState(null)

  const [videoFile, setVideoFile] = useState(null)
  const [uploading, setUploading] = useState(false)
  const [options, setOptions] = useState(DEFAULT_OPTIONS)

  const [imageFile, setImageFile] = useState(null)
  const [imageResult, setImageResult] = useState(null)
  const [imageLoading, setImageLoading] = useState(false)
  const [imageError, setImageError] = useState(null)

  const refreshJobs = useCallback(async (preferredId = null) => {
    setJobsLoading(true)
    try {
      const data = await listVideoJobs({ limit: 20 })
      setJobs(data.jobs ?? [])
      setJobsError(null)
      setSelectedId((current) => {
        if (preferredId) return preferredId
        if (current && (data.jobs ?? []).some((row) => row.id === current)) return current
        return data.jobs?.[0]?.id ?? null
      })
    } catch (error) {
      setJobsError(error)
    } finally {
      setJobsLoading(false)
    }
  }, [])

  useEffect(() => {
    refreshJobs()
  }, [refreshJobs])

  const loadJob = useCallback(async (jobId) => {
    if (!jobId) return
    setDetailLoading(true)
    try {
      const [status, body] = await Promise.all([getVideoJob(jobId), getVideoResult(jobId)])
      setJob(status)
      setResult(body)
      setDetailError(null)
    } catch (error) {
      setDetailError(error)
    } finally {
      setDetailLoading(false)
    }
  }, [])

  useEffect(() => {
    if (selectedId) loadJob(selectedId)
  }, [selectedId, loadJob])

  useEffect(() => {
    if (!selectedId || !job || !['queued', 'processing'].includes(job.status)) return undefined
    const timer = setInterval(async () => {
      try {
        const fresh = await getVideoJob(selectedId)
        setJob(fresh)
        if (['completed', 'failed'].includes(fresh.status)) {
          const body = await getVideoResult(selectedId)
          setResult(body)
          refreshJobs(selectedId)
        }
      } catch {
        // Keep the previous status; the next poll will retry.
      }
    }, 2500)
    return () => clearInterval(timer)
  }, [selectedId, job, refreshJobs])

  const summary = result?.job?.summary
  const selectedJob = job ?? result?.job ?? null

  const observations = useMemo(() => result?.observations ?? [], [result])
  const crossings = useMemo(() => result?.crossings ?? [], [result])

  async function handleVideoUpload(event) {
    event.preventDefault()
    if (!videoFile) {
      setActionError(new Error('Choose a video file first.'))
      return
    }
    setUploading(true)
    setActionError(null)
    try {
      const created = await uploadVideo(videoFile, options)
      setVideoFile(null)
      await refreshJobs(created.id)
      setSelectedId(created.id)
      await loadJob(created.id)
    } catch (error) {
      setActionError(error)
    } finally {
      setUploading(false)
    }
  }

  async function handleImageDetection(event) {
    event.preventDefault()
    if (!imageFile) {
      setImageError(new Error('Choose an image file first.'))
      return
    }
    setImageLoading(true)
    setImageError(null)
    try {
      setImageResult(await detectImage(imageFile))
    } catch (error) {
      setImageError(error)
    } finally {
      setImageLoading(false)
    }
  }

  async function handleReprocess() {
    if (!selectedId) return
    setActionError(null)
    try {
      await reprocessVideo(selectedId)
      await loadJob(selectedId)
      await refreshJobs(selectedId)
    } catch (error) {
      setActionError(error)
    }
  }

  async function handleDelete() {
    if (!selectedId) return
    setActionError(null)
    try {
      await deleteVideo(selectedId)
      setSelectedId(null)
      setJob(null)
      setResult(null)
      await refreshJobs()
    } catch (error) {
      setActionError(error)
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Operations"
        title="Video & camera"
        description="Upload a recorded traffic clip to run pretrained YOLO detection, ByteTrack IDs and a configurable virtual counting line. No live camera stream is connected."
        actions={
          <Pill>
            <Camera size={13} aria-hidden="true" />
            {visionState.data?.loaded ? 'Detector loaded' : 'Detector lazy-loaded'}
          </Pill>
        }
      />

      <Card className="px-4 py-3">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
          <span className="flex items-center gap-2 font-semibold text-ink">
            <Activity size={14} className="text-accent" aria-hidden="true" />
            Detector
          </span>
          <span className="text-muted">
            Weights <span className="font-mono text-[11px] text-ink">{visionState.data?.weights ?? 'yolov8n.pt'}</span>
          </span>
          <span className="text-muted">
            Classes{' '}
            <span className="text-ink">
              {(visionState.data?.classes ?? ['car', 'motorcycle', 'bus', 'truck']).join(', ')}
            </span>
          </span>
          <span className="text-muted lg:ml-auto">
            {visionState.data?.note ?? 'COCO-pretrained fallback; no custom detector is claimed.'}
          </span>
        </div>
      </Card>

      {actionError ? (
        <Notice tone="danger" title="Action failed">
          {actionError.message}
        </Notice>
      ) : null}

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="p-5 xl:col-span-2">
          <CardHeader
            eyebrow="New job"
            title="Process a recorded video"
            subtitle="MP4 / AVI / MOV / MKV / WebM up to 500 MB. Processing is capped by the server frame limit."
          />
          <form className="mt-4 space-y-3" onSubmit={handleVideoUpload}>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-ink">Video file</span>
              <input
                type="file"
                accept="video/*,.mkv"
                onChange={(event) => setVideoFile(event.target.files?.[0] ?? null)}
                className="input w-full text-xs file:mr-3 file:rounded-md file:border-0 file:bg-elevated file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-ink"
              />
            </label>

            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Road ID">
                <input
                  className="input w-full"
                  value={options.roadId}
                  onChange={(event) => setOptions({ ...options, roadId: event.target.value })}
                />
              </Field>
              <Field label="Lanes">
                <input
                  type="number"
                  min="1"
                  max="12"
                  className="input w-full"
                  value={options.laneCount}
                  onChange={(event) => setOptions({ ...options, laneCount: Number(event.target.value) })}
                />
              </Field>
              <Field label="Line orientation">
                <select
                  className="input w-full"
                  value={options.lineOrientation}
                  onChange={(event) => setOptions({ ...options, lineOrientation: event.target.value })}
                >
                  <option value="horizontal">Horizontal</option>
                  <option value="vertical">Vertical</option>
                </select>
              </Field>
            </div>

            <details className="group/advanced rounded-control border border-line">
              <summary className="flex cursor-pointer select-none items-center justify-between gap-3 px-3 py-2.5 text-xs font-medium text-ink">
                Counting line and rate settings
                <span className="text-[11px] font-normal text-muted group-open/advanced:hidden">
                  line position, capacity, interval, stride
                </span>
              </summary>
              <div className="grid gap-3 border-t border-line p-3 sm:grid-cols-2 lg:grid-cols-4">
                <Field label="Line position (0–1)">
                  <input
                    type="number"
                    min="0"
                    max="1"
                    step="0.05"
                    className="input w-full"
                    value={options.linePosition}
                    onChange={(event) => setOptions({ ...options, linePosition: Number(event.target.value) })}
                  />
                </Field>
                <Field label="Capacity / interval">
                  <input
                    type="number"
                    min="1"
                    className="input w-full"
                    value={options.capacityPerInterval}
                    onChange={(event) =>
                      setOptions({ ...options, capacityPerInterval: Number(event.target.value) })
                    }
                  />
                </Field>
                <Field label="Interval (seconds)">
                  <input
                    type="number"
                    min="1"
                    max="3600"
                    className="input w-full"
                    value={options.intervalSeconds}
                    onChange={(event) =>
                      setOptions({ ...options, intervalSeconds: Number(event.target.value) })
                    }
                  />
                </Field>
                <Field label="Frame stride">
                  <input
                    type="number"
                    min="1"
                    max="60"
                    className="input w-full"
                    value={options.frameStride}
                    onChange={(event) => setOptions({ ...options, frameStride: Number(event.target.value) })}
                  />
                </Field>
              </div>
            </details>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-[11px] text-muted">
                Counts are stored in SQLite and classified against the capacity you set.
              </p>
              <Button type="submit" loading={uploading}>
                <Upload size={15} aria-hidden="true" />
                Upload & process
              </Button>
            </div>
          </form>
        </Card>

        <Card className="p-5">
          <CardHeader
            title="Recent jobs"
            subtitle="Select a job to inspect its preview, counts and stored observations."
            action={
              !jobsLoading ? (
                <span className="text-[11px] tabular-nums text-muted">{jobs.length}</span>
              ) : null
            }
          />
          {jobsLoading ? (
            <p className="mt-4 text-xs text-muted" aria-busy="true">
              Loading jobs…
            </p>
          ) : jobsError ? (
            <p className="mt-4 text-xs text-rose-600 dark:text-rose-400">{jobsError.message}</p>
          ) : jobs.length === 0 ? (
            <EmptyState className="mt-4" description="No video jobs yet. Upload a short clip to start." />
          ) : (
            <ul className="mt-3 max-h-[360px] space-y-1.5 overflow-y-auto pr-1 scrollbar-thin">
              {jobs.map((row) => (
                <li key={row.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedId(row.id)}
                    className={`w-full rounded-control border p-2.5 text-left transition-colors ${
                      row.id === selectedId
                        ? 'border-accent/40 bg-accent-soft/60 dark:bg-blue-500/10'
                        : 'border-line hover:bg-elevated'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-medium text-ink">
                        #{row.id} · {row.filename}
                      </span>
                      <StatusPill status={row.status} />
                    </div>
                    <p className="mt-1 text-[11px] text-muted">
                      {row.road_id} · {formatNumber(row.total_vehicles ?? 0)} counted ·{' '}
                      {formatNumber(row.processed_frames ?? 0)} frames
                    </p>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {detailError ? (
        <Notice tone="danger" title="Job detail unavailable">
          {detailError.message}
        </Notice>
      ) : null}

      {selectedJob ? (
        <JobDetail
          job={selectedJob}
          result={result}
          summary={summary}
          observations={observations}
          crossings={crossings}
          loading={detailLoading}
          onReprocess={handleReprocess}
          onDelete={handleDelete}
        />
      ) : null}

      <StillImageCard
        imageFile={imageFile}
        setImageFile={setImageFile}
        imageResult={imageResult}
        imageLoading={imageLoading}
        imageError={imageError}
        onSubmit={handleImageDetection}
      />
    </div>
  )
}

function JobDetail({ job, result, summary, observations, crossings, loading, onReprocess, onDelete }) {
  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <CardHeader
          title={`Job #${job.id} · ${job.filename}`}
          subtitle={`${job.road_id} · ${job.config?.lane_count ?? '—'} lanes · line ${job.config?.line_orientation ?? '—'} @ ${job.config?.line_position ?? '—'}`}
        />
        <div className="flex flex-wrap items-center gap-2">
          <StatusPill status={job.status} />
          <Button
            variant="secondary"
            onClick={onReprocess}
            disabled={job.status === 'processing'}
            className="!h-8 text-xs"
          >
            <RefreshCw size={13} aria-hidden="true" />
            Reprocess
          </Button>
          <Button
            variant="ghost"
            onClick={onDelete}
            disabled={job.status === 'processing'}
            className="!h-8 text-xs"
          >
            <Trash2 size={13} aria-hidden="true" />
            Delete
          </Button>
        </div>
      </div>

      {['queued', 'processing'].includes(job.status) ? (
        <Notice tone="info" className="mt-4">
          <span className="inline-flex items-center gap-2">
            <Loader2 size={14} className="animate-spin" aria-hidden="true" />
            Processing {formatNumber(job.processed_frames ?? 0)} frames; this panel refreshes
            automatically.
          </span>
        </Notice>
      ) : null}
      {job.status === 'failed' ? (
        <Notice tone="danger" title="Processing failed" className="mt-4">
          {job.error ?? 'Processing failed.'}
        </Notice>
      ) : null}

      {loading && !result ? (
        <p className="mt-4 text-xs text-muted" aria-busy="true">
          Loading result…
        </p>
      ) : null}

      {summary ? (
        <>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Metric label="Vehicles counted" value={formatNumber(summary.total_vehicles)} />
            <Metric
              label="Avg / interval"
              value={summary.average_per_interval ?? 0}
              hint={`${summary.interval_seconds ?? 60}s intervals`}
            />
            <Metric
              label="Intervals"
              value={formatNumber(summary.intervals_observed)}
              hint={`${formatNumber(summary.frames_processed ?? 0)} frames processed`}
            />
            <Metric
              label="Peak interval"
              value={
                summary.peak_interval ? formatNumber(summary.peak_interval.count) : 0
              }
              hint={
                summary.peak_interval
                  ? `interval #${summary.peak_interval.interval_index}`
                  : 'no crossings'
              }
            />
          </div>

          <div className="mt-4 grid gap-4 xl:grid-cols-3">
            <div className="space-y-3 xl:col-span-2">
              {job.preview_url ? (
                <div className="overflow-hidden rounded-control border border-line bg-slate-950">
                  <img
                    src={`${previewUrl(job.id)}?v=${encodeURIComponent(job.updated_at ?? '')}`}
                    alt={`Annotated preview for job ${job.id}`}
                    className="max-h-[420px] w-full object-contain"
                  />
                </div>
              ) : (
                <EmptyState description="No annotated preview has been generated for this job." />
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <SummaryList
                  title="Counts by class"
                  rows={Object.entries(summary.counts_by_class ?? {})}
                  empty="No line crossings recorded."
                  capitalize
                />
                <SummaryList
                  title="Counts by lane / direction"
                  rows={[
                    ...Object.entries(summary.counts_by_lane ?? {}).map(([lane, count]) => [
                      `Lane ${lane}`,
                      count,
                    ]),
                    ...Object.entries(summary.counts_by_direction ?? {}).map(([direction, count]) => [
                      direction.replaceAll('_', ' '),
                      count,
                    ]),
                  ]}
                  empty="No crossings recorded."
                  capitalize
                />
              </div>
            </div>

            <div className="space-y-3">
              <div className="rounded-control border border-line p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
                    <Gauge size={13} aria-hidden="true" />
                    Overall congestion
                  </p>
                  <CongestionBadge level={summary.overall_congestion?.level} />
                </div>
                <p className="mt-2 text-[11px] leading-5 text-muted">
                  {summary.overall_congestion?.reason}
                </p>
                <div className="mt-2.5 grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-control bg-elevated p-2">
                    <span className="block text-[10px] text-muted">Density ratio</span>
                    <span className="font-semibold tabular-nums text-ink">
                      {summary.overall_congestion?.density_ratio ?? 0}
                    </span>
                  </div>
                  <div className="rounded-control bg-elevated p-2">
                    <span className="block text-[10px] text-muted">Capacity</span>
                    <span className="font-semibold tabular-nums text-ink">
                      {summary.overall_congestion?.capacity ?? '—'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="rounded-control border border-line p-3.5">
                <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
                  <Activity size={13} aria-hidden="true" />
                  Advisory forecast
                </p>
                {result?.forecast?.predictions?.length ? (
                  <ul className="mt-2 space-y-1 text-[11px] text-muted">
                    {result.forecast.predictions.map((row) => (
                      <li key={row.step} className="flex justify-between gap-3">
                        <span>+{row.window_start_offset_seconds}s</span>
                        <span className="font-medium tabular-nums text-ink">{row.predicted_count}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2 text-[11px] text-muted">Not enough observations yet.</p>
                )}
                <p className="mt-2 text-[10px] leading-4 text-muted">{result?.forecast?.note}</p>
              </div>

              {result?.signal?.after?.allocation?.length ? (
                <div className="rounded-control border border-line p-3.5">
                  <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
                    <Timer size={13} aria-hidden="true" />
                    Signal advisory
                  </p>
                  <ul className="mt-2 space-y-1 text-[11px] text-muted">
                    {result.signal.after.allocation.map((row) => (
                      <li key={row.approach} className="flex justify-between gap-3">
                        <span className="capitalize">{row.approach.replaceAll('-', ' ')}</span>
                        <span className="font-medium tabular-nums text-ink">
                          {row.recommended_green_seconds}s
                        </span>
                      </li>
                    ))}
                  </ul>
                  <p className="mt-2 text-[10px] leading-4 text-muted">{result.signal.explanation}</p>
                </div>
              ) : null}

              {job.output_url ? (
                <a
                  href={job.output_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-accent hover:underline"
                >
                  <Play size={13} aria-hidden="true" />
                  Open annotated video
                </a>
              ) : null}
            </div>
          </div>

          <EvidenceTabs observations={observations} crossings={crossings} />
        </>
      ) : job.status === 'completed' ? (
        <EmptyState className="mt-4" description="This job has no result payload yet." />
      ) : null}
    </Card>
  )
}

function SummaryList({ title, rows, empty, capitalize = false }) {
  return (
    <div className="rounded-control border border-line p-3">
      <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">{title}</p>
      <ul className="mt-2 space-y-1 text-[11px] text-muted">
        {rows.length ? (
          rows.map(([name, count]) => (
            <li key={name} className="flex justify-between gap-3">
              <span className={capitalize ? 'capitalize' : ''}>{name.replaceAll('_', ' ')}</span>
              <span className="font-medium tabular-nums text-ink">{formatNumber(count)}</span>
            </li>
          ))
        ) : (
          <li className="text-muted/80">{empty}</li>
        )}
      </ul>
    </div>
  )
}

function EvidenceTabs({ observations, crossings }) {
  const [tab, setTab] = useState('observations')

  return (
    <div className="mt-5 border-t border-line pt-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-xs font-semibold text-ink">
          <Film size={14} aria-hidden="true" />
          Stored evidence
        </p>
        <SegmentedControl
          label="Stored video evidence"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'observations', label: `Observations (${observations.length})` },
            { value: 'crossings', label: `Crossings (${crossings.length})` },
          ]}
        />
      </div>

      <div className="mt-3">
        {tab === 'observations' ? (
          <DataTable
            data={observations}
            rowKey="id"
            caption="Vehicle observations"
            initialSort={{ key: 'window_start', direction: 'asc' }}
            initialPageSize={8}
            columns={[
              {
                key: 'window_start',
                header: 'Window',
                render: (row) =>
                  row.window_start ? new Date(row.window_start).toLocaleString() : '—',
              },
              { key: 'lane_id', header: 'Lane' },
              {
                key: 'vehicle_type',
                header: 'Type',
                render: (row) => <span className="capitalize">{row.vehicle_type}</span>,
              },
              {
                key: 'direction',
                header: 'Direction',
                render: (row) => row.direction?.replaceAll('_', ' '),
              },
              { key: 'vehicle_count', header: 'Count', align: 'right' },
            ]}
          />
        ) : (
          <DataTable
            data={crossings}
            rowKey="id"
            caption="Vehicle line crossings"
            initialSort={{ key: 'timestamp_seconds', direction: 'asc' }}
            initialPageSize={8}
            columns={[
              { key: 'track_id', header: 'Track' },
              {
                key: 'vehicle_type',
                header: 'Type',
                render: (row) => <span className="capitalize">{row.vehicle_type}</span>,
              },
              {
                key: 'direction',
                header: 'Direction',
                render: (row) => row.direction?.replaceAll('_', ' '),
              },
              { key: 'lane_id', header: 'Lane' },
              {
                key: 'timestamp_seconds',
                header: 'Time',
                render: (row) => `${Number(row.timestamp_seconds ?? 0).toFixed(1)}s`,
              },
              {
                key: 'confidence',
                header: 'Conf.',
                align: 'right',
                render: (row) =>
                  row.confidence != null ? Number(row.confidence).toFixed(2) : '—',
              },
            ]}
          />
        )}
      </div>
    </div>
  )
}

function StillImageCard({
  imageFile,
  setImageFile,
  imageResult,
  imageLoading,
  imageError,
  onSubmit,
}) {
  return (
    <Card className="p-5">
      <CardHeader
        eyebrow="Single frame"
        title="Still-image detection"
        subtitle="Run the same pretrained detector on one image and inspect the annotated preview."
      />
      <form className="mt-4 flex flex-wrap items-end gap-3" onSubmit={onSubmit}>
        <label className="block min-w-[240px] flex-1">
          <span className="mb-1 block text-xs font-medium text-ink">Image file</span>
          <input
            type="file"
            accept="image/*"
            onChange={(event) => setImageFile(event.target.files?.[0] ?? null)}
            className="input w-full text-xs file:mr-3 file:rounded-md file:border-0 file:bg-elevated file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-ink"
          />
        </label>
        <Button type="submit" loading={imageLoading}>
          <Camera size={15} aria-hidden="true" />
          Detect vehicles
        </Button>
      </form>

      {imageError ? (
        <Notice tone="danger" className="mt-3">
          {imageError.message}
        </Notice>
      ) : null}

      {imageResult ? (
        <div className="mt-4 grid gap-4 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <img
              src={imageResult.preview_base64}
              alt="Annotated vehicle detection preview"
              className="max-h-[460px] w-full rounded-control border border-line bg-slate-950 object-contain"
            />
          </div>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              {Object.entries(imageResult.counts ?? {}).map(([name, count]) => (
                <div key={name} className="rounded-control border border-line p-2.5">
                  <span className="block text-[10px] capitalize text-muted">{name}</span>
                  <span className="text-lg font-semibold tabular-nums text-ink">{count}</span>
                </div>
              ))}
            </div>
            <div className="max-h-64 overflow-auto rounded-control border border-line p-2 scrollbar-thin">
              <table className="min-w-full text-[11px]">
                <thead className="sticky top-0 bg-surface">
                  <tr className="text-left text-muted">
                    <th className="py-1 pr-2 font-semibold">Class</th>
                    <th className="py-1 pr-2 font-semibold">Conf.</th>
                    <th className="py-1 font-semibold">Box</th>
                  </tr>
                </thead>
                <tbody>
                  {(imageResult.detections ?? []).map((det, index) => (
                    <tr key={`${det.class}-${index}`} className="border-t border-line/70">
                      <td className="py-1 pr-2 capitalize text-ink">{det.class}</td>
                      <td className="py-1 pr-2 tabular-nums text-muted">
                        {Number(det.confidence).toFixed(2)}
                      </td>
                      <td className="py-1 font-mono text-[10px] text-muted">
                        {det.bbox.join(', ')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="flex items-start gap-2 text-[11px] leading-5 text-muted">
              <CheckCircle2 size={13} className="mt-0.5 shrink-0" aria-hidden="true" />
              {imageResult.model?.note}
            </p>
          </div>
        </div>
      ) : null}
    </Card>
  )
}

function Field({ label, children }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium text-ink">{label}</span>
      {children}
    </label>
  )
}
