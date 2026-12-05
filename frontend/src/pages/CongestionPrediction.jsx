import { useState } from 'react'
import {
  AlertTriangle,
  ArrowRight,
  BrainCircuit,
  ChevronDown,
  Cpu,
  RefreshCw,
  RotateCcw,
  Sparkles,
} from 'lucide-react'
import { Link } from 'react-router-dom'

import Card, { CardHeader } from '../components/common/Card'
import Button from '../components/common/Button'
import FormField from '../components/common/FormField'
import { CongestionBadge } from '../components/common/Badge'
import EmptyState from '../components/common/EmptyState'
import Notice from '../components/common/Notice'
import PageHeader from '../components/common/PageHeader'
import PageLoader from '../components/common/PageLoader'
import useApi from '../hooks/useApi'
import { getMlInfo, getMlSamples, getMlModelInfo, predictFromSample } from '../api/mlApi'
import { formatIndex, formatNumber, hourLabel } from '../utils/analytics'

const LAG_FIELDS = Array.from({ length: 10 }, (_, i) => `feature_${i}`)

function sampleLabel(sample) {
  return `#${sample.sample_index} · ${hourLabel(sample.hour_of_day)} · index ${formatIndex(sample.volume)}`
}

export default function CongestionPrediction() {
  const infoState = useApi(() => getMlInfo(), [])
  const modelState = useApi(() => getMlModelInfo(), [])

  const [split, setSplit] = useState('test')
  const [locationId, setLocationId] = useState(0)
  const [sampleIndex, setSampleIndex] = useState(null)
  const [overrides, setOverrides] = useState({})
  const [result, setResult] = useState(null)
  const [error, setError] = useState(null)
  const [submitting, setSubmitting] = useState(false)

  const samplesState = useApi(() => getMlSamples({ locationId, split }), [locationId, split])

  if (infoState.error) {
    return (
      <div className="space-y-5">
        <PredictionHeader />
        <Notice
          tone="danger"
          title="Prediction service unavailable"
          action={
            <Button variant="secondary" onClick={infoState.refetch} className="!h-8 text-xs">
              <RefreshCw size={13} aria-hidden="true" />
              Retry
            </Button>
          }
        >
          {infoState.error.message}
        </Notice>
      </div>
    )
  }

  if (infoState.loading || modelState.loading) return <PageLoader label="Loading model context…" />

  const info = infoState.data
  const modelInfo = modelState.data
  const overrideCount = Object.keys(overrides).length

  async function runPrediction() {
    setSubmitting(true)
    setError(null)
    try {
      const data = await predictFromSample({
        location_id: locationId,
        split,
        sample_index: sampleIndex,
        overrides,
      })
      setResult(data)
    } catch (err) {
      setError(err)
      setResult(null)
    } finally {
      setSubmitting(false)
    }
  }

  function resetForm() {
    setOverrides({})
    setSampleIndex(null)
    setSplit('test')
    setLocationId(0)
    setResult(null)
    setError(null)
  }

  return (
    <div className="space-y-5">
      <PredictionHeader />

      <div className="grid gap-4 xl:grid-cols-5">
        <Card className="p-5 xl:col-span-3">
          <CardHeader
            eyebrow="Input"
            title="Select a real dataset window"
            subtitle="The model scores the next 15-minute batch from 48 features in the selected observation."
          />

          <div className="mt-5 grid gap-4 sm:grid-cols-3">
            <FormField id="pred-split" label="Partition">
              <select
                id="pred-split"
                className="input"
                value={split}
                onChange={(event) => {
                  setSplit(event.target.value)
                  setSampleIndex(null)
                }}
              >
                <option value="train">Train</option>
                <option value="test">Test</option>
              </select>
            </FormField>

            <FormField id="pred-location" label="Sensor">
              <select
                id="pred-location"
                className="input"
                value={locationId}
                onChange={(event) => {
                  setLocationId(Number(event.target.value))
                  setSampleIndex(null)
                }}
              >
                {Array.from({ length: 36 }, (_, id) => (
                  <option key={id} value={id}>
                    Location {id}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField
              id="pred-sample"
              label="Sequence window"
              hint={
                samplesState.error
                  ? 'Could not load windows'
                  : samplesState.data?.total != null
                    ? `${formatNumber(samplesState.data.total)} available`
                    : undefined
              }
            >
              <select
                id="pred-sample"
                className="input"
                value={sampleIndex ?? ''}
                onChange={(event) =>
                  setSampleIndex(event.target.value === '' ? null : Number(event.target.value))
                }
              >
                <option value="">Choose a window…</option>
                {(samplesState.data?.rows ?? []).map((sample) => (
                  <option key={sample.sample_index} value={sample.sample_index}>
                    {sampleLabel(sample)}
                  </option>
                ))}
              </select>
            </FormField>
          </div>

          <details className="group/advanced mt-4 rounded-control border border-line">
            <summary className="flex cursor-pointer select-none items-center gap-2 px-3.5 py-2.5 text-xs font-medium text-muted transition-colors hover:text-ink">
              <Sparkles size={13} aria-hidden="true" />
              Advanced inputs · override recent lag readings
              {overrideCount ? (
                <span className="rounded-full bg-accent-soft px-1.5 py-0.5 text-[10px] font-semibold text-accent">
                  {overrideCount} set
                </span>
              ) : null}
              <ChevronDown
                size={13}
                aria-hidden="true"
                className="ml-auto transition-transform group-open/advanced:rotate-180"
              />
            </summary>
            <div className="border-t border-line px-3.5 py-3">
              <p className="text-[11px] leading-5 text-muted">
                Values are on the normalized 0–1 traffic-index scale. Only these ten readings may be
                overridden; hour, lanes and the remaining context stay tied to the selected window.
              </p>
              <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {LAG_FIELDS.map((field) => (
                  <label key={field} className="text-xs">
                    <span className="font-medium text-muted">
                      {field} · −{(9 - Number(field.split('_')[1])) * 15} min
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={1}
                      step={0.01}
                      className="input mt-1 !h-9"
                      placeholder="Dataset value"
                      value={overrides[field] ?? ''}
                      onChange={(event) => {
                        const raw = event.target.value
                        setOverrides((current) => {
                          const next = { ...current }
                          if (raw === '') delete next[field]
                          else next[field] = Number(raw)
                          return next
                        })
                      }}
                    />
                  </label>
                ))}
              </div>
            </div>
          </details>

          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            <Button onClick={runPrediction} disabled={submitting || sampleIndex === null}>
              <BrainCircuit size={15} aria-hidden="true" />
              {submitting ? 'Scoring…' : 'Run prediction'}
            </Button>
            <Button variant="secondary" onClick={resetForm} disabled={submitting}>
              <RotateCcw size={14} aria-hidden="true" />
              Reset
            </Button>
            {sampleIndex === null ? (
              <span className="text-[11px] text-muted">Choose a sequence window to enable scoring.</span>
            ) : null}
          </div>

          {error ? (
            <Notice tone="danger" title="Prediction failed" className="mt-4">
              {error.message}
            </Notice>
          ) : null}

          <details className="group/method mt-4 rounded-control bg-elevated/50 px-3.5 py-3 text-xs text-muted">
            <summary className="flex cursor-pointer select-none items-center gap-2 font-medium text-muted">
              <Cpu size={13} aria-hidden="true" />
              How the prediction is produced
              <ChevronDown
                size={12}
                aria-hidden="true"
                className="ml-auto transition-transform group-open/method:rotate-180"
              />
            </summary>
            <div className="mt-2 space-y-1.5 leading-5">
              <p>
                The backend reads the exact 48-column row from the SADG export, restores the training
                column order, and scores it with the persisted HistGradientBoosting regressor.
              </p>
              <p>
                The output is a traffic index for the next 15-minute batch. The dataset also stores
                the observed value, so the result is a real example error — not a re-evaluation of
                the model.
              </p>
            </div>
          </details>
        </Card>

        <Card className="p-5 xl:col-span-2">
          <CardHeader
            eyebrow="Output"
            title="Prediction vs observed"
            subtitle="Traffic index · 0–1 scale"
          />

          {!result ? (
            <EmptyState
              className="mt-4 !min-h-[310px]"
              icon={BrainCircuit}
              title="No prediction yet"
              description="Select a window and run the model to compare its forecast with the observed dataset value."
            />
          ) : (
            <PredictionResult result={result} modelInfo={modelInfo} />
          )}
        </Card>
      </div>

      <ModelSummary modelInfo={modelInfo} info={info} />
    </div>
  )
}

function PredictionHeader() {
  return (
    <PageHeader
      eyebrow="Model operations"
      title="Next 15-minute congestion"
      description="Query the persisted SADG regressor against a real observation window. The output is a normalized traffic index, not a vehicle count."
      actions={
        <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 py-1 text-[11px] font-medium text-muted">
          <Cpu size={12} aria-hidden="true" />
          Persisted model
        </span>
      }
    />
  )
}

function PredictionResult({ result, modelInfo }) {
  const gap = result.prediction.volume - result.actual.volume
  const pctGap = result.actual.volume ? (gap / result.actual.volume) * 100 : null
  const mae = modelInfo?.model?.test_metrics?.mae

  return (
    <div className="mt-4 space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-control border border-blue-200 bg-blue-50/70 p-3.5 dark:border-blue-500/25 dark:bg-blue-500/10">
          <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-blue-700 dark:text-blue-300">
            Predicted
          </p>
          <p className="metric-value mt-1 text-[1.75rem] text-blue-700 dark:text-blue-200">
            {formatIndex(result.prediction.volume, 3)}
          </p>
          <div className="mt-2">
            <CongestionBadge level={result.prediction.congestion_level} />
          </div>
        </div>

        <div className="rounded-control border border-line bg-elevated/50 p-3.5">
          <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">Observed</p>
          <p className="metric-value mt-1 text-[1.75rem]">{formatIndex(result.actual.volume, 3)}</p>
          <div className="mt-2">
            <CongestionBadge level={result.actual.congestion_level} />
          </div>
        </div>
      </div>

      <ValueScale predicted={result.prediction.volume} actual={result.actual.volume} />

      <div className="flex items-center justify-between gap-3 rounded-control border border-line px-3 py-2.5 text-xs">
        <span className="text-muted">Prediction gap</span>
        <span className={`font-semibold tabular-nums ${gap >= 0 ? 'text-amber-600 dark:text-amber-300' : 'text-emerald-600 dark:text-emerald-300'}`}>
          {gap >= 0 ? '+' : ''}
          {formatIndex(gap, 3)} index
          {pctGap !== null ? ` · ${pctGap >= 0 ? '+' : ''}${pctGap.toFixed(1)}%` : ''}
        </span>
      </div>

      <div className="rounded-control bg-elevated/50 px-3 py-2.5 text-[11px] leading-5 text-muted">
        <p className="font-medium text-ink">
          Location {result.input.location_id} · {result.input.split} partition · window #
          {result.input.sample_index}
        </p>
        <p className="mt-0.5">
          {result.input.hour_of_day != null ? `${hourLabel(result.input.hour_of_day)} · ` : ''}
          {mae != null
            ? `verified test MAE is ${formatIndex(mae, 3)} index points; a single comparison is one draw from that error distribution.`
            : 'single-window comparison; not a live accuracy measurement.'}
        </p>
      </div>

      <details className="group/lags rounded-control border border-line">
        <summary className="flex cursor-pointer select-none items-center gap-2 px-3 py-2 text-xs font-medium text-muted transition-colors hover:text-ink">
          Inputs passed to the model
          <ChevronDown
            size={12}
            aria-hidden="true"
            className="ml-auto transition-transform group-open/lags:rotate-180"
          />
        </summary>
        <div className="border-t border-line p-3">
          <InputTable result={result} />
        </div>
      </details>
    </div>
  )
}

function ValueScale({ predicted, actual }) {
  const clamp = (value) => Math.max(0, Math.min(1, Number(value) || 0)) * 100
  const predictedPct = clamp(predicted)
  const actualPct = clamp(actual)

  return (
    <div className="rounded-control border border-line px-3 py-3">
      <div className="mb-3 flex items-center justify-between text-[10px] font-medium text-muted">
        <span>0.0</span>
        <span>Index scale</span>
        <span>1.0</span>
      </div>
      <div className="relative h-2 rounded-full bg-line">
        <span
          className="absolute -top-1 h-4 w-0.5 -translate-x-1/2 rounded-full bg-ink"
          style={{ left: `${actualPct}%` }}
          title="Observed"
        />
        <span
          className="absolute -top-1.5 h-5 w-1 -translate-x-1/2 rounded-full bg-blue-600 ring-2 ring-surface"
          style={{ left: `${predictedPct}%` }}
          title="Predicted"
        />
      </div>
      <div className="mt-3 flex items-center gap-4 text-[10px] text-muted">
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-1 rounded-full bg-blue-600" aria-hidden="true" />
          Predicted
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-0.5 rounded-full bg-ink" aria-hidden="true" />
          Observed
        </span>
      </div>
    </div>
  )
}

function InputTable({ result }) {
  const lags = result.lags_used ?? {}
  const entries = Object.entries(lags)
  const mean = entries.length
    ? entries.reduce((sum, [, value]) => sum + value, 0) / entries.length
    : null

  if (!entries.length) return <p className="text-xs text-muted">No lag inputs returned.</p>

  return (
    <div>
      <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-[11px] sm:grid-cols-2">
        {entries.map(([column, value], index) => (
          <div key={column} className="flex items-center justify-between gap-2 border-b border-line/60 py-1">
            <span className="font-mono text-muted">{column}</span>
            <span className="text-muted">
              {index === entries.length - 1 ? '−15 min' : `−${(entries.length - 1 - index) * 15} min`}
            </span>
            <span className="font-semibold tabular-nums text-ink">{formatIndex(value, 3)}</span>
          </div>
        ))}
      </div>
      {mean !== null ? (
        <p className="mt-2 text-[11px] text-muted">
          10-lag average: <span className="font-semibold text-ink">{formatIndex(mean, 3)}</span> · covers
          the previous 150 minutes.
        </p>
      ) : null}
    </div>
  )
}

function ModelSummary({ modelInfo, info }) {
  const model = modelInfo?.model
  const metrics = model?.test_metrics

  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="eyebrow">Model context</p>
          <h2 className="section-title mt-1">{model?.name ?? 'Persisted regressor'}</h2>
          <p className="mt-1 text-xs text-muted">
            {model?.algorithm ?? 'HistGradientBoosting'} · trained on {formatNumber(info?.dataset?.train_rows)} rows.
          </p>
        </div>
        <Link to="/model" className="inline-flex items-center gap-1.5 text-xs font-semibold text-accent hover:text-accent-strong">
          Full model report
          <ArrowRight size={13} aria-hidden="true" />
        </Link>
      </div>

      <dl className="mt-4 grid gap-3 sm:grid-cols-3">
        {[
          ['Test MAE', metrics ? formatIndex(metrics.mae, 4) : '—', 'mean absolute error'],
          ['Test RMSE', metrics ? formatIndex(metrics.rmse, 4) : '—', 'large errors penalized'],
          ['Test R²', metrics?.r2 != null ? metrics.r2.toFixed(4) : '—', 'variance explained'],
        ].map(([label, value, hint]) => (
          <div key={label} className="rounded-control border border-line px-3.5 py-3">
            <dt className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">{label}</dt>
            <dd className="metric-value mt-1 text-xl">{value}</dd>
            <dd className="mt-0.5 text-[10px] text-muted">{hint}</dd>
          </div>
        ))}
      </dl>
    </Card>
  )
}
