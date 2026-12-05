import {
  Boxes,
  Cpu,
  Database,
  GitBranch,
  Layers,
  RefreshCw,
  Workflow,
} from 'lucide-react'

import Card, { CardHeader } from '../components/common/Card'
import Button from '../components/common/Button'
import KeyTerm from '../components/common/KeyTerm'
import Collapsible from '../components/common/Collapsible'
import Notice from '../components/common/Notice'
import PageHeader from '../components/common/PageHeader'
import PageLoader from '../components/common/PageLoader'
import useApi from '../hooks/useApi'
import { getMlInfo } from '../api/mlApi'
import { formatIndex, formatNumber } from '../utils/analytics'
import { CONGESTION_META } from '../utils/constants'

export default function ModelInfo() {
  const { data, error, loading, refetch } = useApi(() => getMlInfo(), [])

  if (error) {
    return (
      <div className="space-y-5">
        <ModelHeader />
        <Notice
          tone="danger"
          title="Model report unavailable"
          action={
            <Button variant="secondary" onClick={refetch} className="!h-8 text-xs">
              <RefreshCw size={13} aria-hidden="true" />
              Retry
            </Button>
          }
        >
          {error.message ?? 'The persisted model report could not be loaded.'}
        </Notice>
      </div>
    )
  }

  if (loading || !data) return <PageLoader label="Loading model report…" />

  const info = data
  const model = info.model
  const metrics = model?.test_metrics
  const candidateData = model?.validation?.candidates
  const selected = model?.validation?.selected

  return (
    <div className="space-y-5">
      <ModelHeader model={model} />

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-start justify-between gap-4 p-5">
          <div className="min-w-0">
            <p className="eyebrow">Served model</p>
            <h2 className="mt-1 text-lg font-semibold tracking-[-0.02em] text-ink">
              {model?.name ?? 'Trained regressor'}
            </h2>
            <p className="mt-1 text-xs text-muted">
              {model?.algorithm ?? '—'} · version {model?.version ?? '—'} · trained{' '}
              {model?.trained_at ? new Date(model.trained_at).toLocaleString() : '—'}
            </p>
          </div>
          <PillBadge available={model?.available} />
        </div>

        <dl className="grid divide-y divide-line border-t border-line sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          <MetricBlock
            label={<KeyTerm term="MAE">Test MAE</KeyTerm>}
            value={metrics ? formatIndex(metrics.mae, 4) : '—'}
            hint="Average absolute miss in index points."
          />
          <MetricBlock
            label={<KeyTerm term="RMSE">Test RMSE</KeyTerm>}
            value={metrics ? formatIndex(metrics.rmse, 4) : '—'}
            hint="Penalizes larger misses more heavily."
          />
          <MetricBlock
            label={<KeyTerm term="R²">Test R²</KeyTerm>}
            value={metrics?.r2 != null ? metrics.r2.toFixed(4) : '—'}
            hint={`Variance explained on ${formatNumber(metrics?.n)} untouched test rows.`}
          />
        </dl>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-line px-5 py-3 text-[11px] text-muted">
          <span>
            Prediction target: traffic index 15 minutes ahead · normalized 0–1.
          </span>
          {model?.baseline_test ? (
            <span>
              Ridge baseline MAE {formatIndex(model.baseline_test.mae, 4)} · R²{' '}
              {model.baseline_test.r2?.toFixed?.(4) ?? '—'}.
            </span>
          ) : null}
        </div>
      </Card>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="p-5 xl:col-span-2">
          <CardHeader
            eyebrow="Evaluation"
            title="Algorithm selection"
            subtitle="Candidates compared on the chronological validation tail of the training block."
            action={
              selected ? (
                <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold text-emerald-700 dark:border-emerald-500/25 dark:bg-emerald-500/10 dark:text-emerald-300">
                  {selected} selected
                </span>
              ) : null
            }
          />

          {candidateData ? (
            <CandidateTable validation={candidateData} selected={selected} />
          ) : (
            <p className="mt-4 text-sm text-muted">No candidate comparison was persisted.</p>
          )}

          <div className="mt-4 grid gap-3 border-t border-line pt-3 text-[11px] leading-5 text-muted sm:grid-cols-3">
            <p>
              <span className="font-semibold text-ink">Split discipline.</span> Train and test are
              disjoint contiguous blocks; test rows never enter fitting.
            </p>
            <p>
              <span className="font-semibold text-ink">Validation.</span> The final 10% of each train
              location is held out chronologically for candidate selection.
            </p>
            <p>
              <span className="font-semibold text-ink">Final report.</span> The selected model is
              refit on the full train block and scored once on test.
            </p>
          </div>
        </Card>

        <div className="space-y-4">
          <Card className="p-5">
            <CardHeader
              title="Congestion bands"
              subtitle="P25 / P60 / P85 quantiles of train targets."
            />
            <div className="mt-4 space-y-2">
              <BandRow level="low" label={`< ${formatIndex(info.thresholds?.moderate, 4)}`} />
              <BandRow
                level="moderate"
                label={`${formatIndex(info.thresholds?.moderate, 4)} – ${formatIndex(info.thresholds?.high, 4)}`}
              />
              <BandRow
                level="high"
                label={`${formatIndex(info.thresholds?.high, 4)} – ${formatIndex(info.thresholds?.severe, 4)}`}
              />
              <BandRow level="severe" label={`≥ ${formatIndex(info.thresholds?.severe, 4)}`} />
            </div>
          </Card>

          <Card className="p-5">
            <CardHeader title="Training context" subtitle="Persisted dataset facts." />
            <dl className="mt-4 space-y-2 text-xs">
              {[
                ['Train rows', formatNumber(info.dataset?.train_rows)],
                ['Test rows', formatNumber(info.dataset?.test_rows)],
                ['Sensors', formatNumber(info.dataset?.locations)],
                ['Input features', '48'],
              ].map(([label, value]) => (
                <div key={label} className="flex items-center justify-between gap-3 border-b border-line/60 pb-2 last:border-0 last:pb-0">
                  <dt className="text-muted">{label}</dt>
                  <dd className="font-semibold tabular-nums text-ink">{value}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-3 text-[11px] leading-5 text-muted">
              The persisted report in <span className="font-mono">metadata.json</span> is the only
              source for these accuracy numbers.
            </p>
          </Card>
        </div>
      </div>

      <MethodologySection info={info} />
    </div>
  )
}

function ModelHeader({ model }) {
  return (
    <PageHeader
      eyebrow="Platform"
      title="Model & methodology"
      description="Verified evaluation, algorithm selection and the end-to-end pipeline behind the persisted SADG regressor."
      actions={<PillBadge available={model?.available} compact />}
    />
  )
}

function MetricBlock({ label, value, hint }) {
  return (
    <div className="px-5 py-4">
      <dt className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">{label}</dt>
      <dd className="metric-value mt-1 text-[1.75rem] leading-none">{value}</dd>
      <dd className="mt-1.5 text-[11px] leading-4 text-muted">{hint}</dd>
    </div>
  )
}

function PillBadge({ available, compact = false }) {
  if (available) {
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 font-medium text-emerald-700 dark:border-emerald-500/25 dark:bg-emerald-500/10 dark:text-emerald-300 ${
          compact ? 'px-2.5 py-1 text-[11px]' : 'px-2.5 py-1 text-xs'
        }`}
      >
        <span className="status-dot bg-emerald-500" aria-hidden="true" />
        Artifacts connected
      </span>
    )
  }

  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-medium text-rose-700 dark:border-rose-500/25 dark:bg-rose-500/10 dark:text-rose-300">
      Artifacts missing
    </span>
  )
}

function CandidateTable({ validation, selected }) {
  return (
    <div className="mt-4 overflow-x-auto rounded-control border border-line scrollbar-thin">
      <table className="min-w-full text-xs">
        <caption className="sr-only">Algorithm candidates on the chronological validation tail</caption>
        <thead className="bg-elevated">
          <tr>
            {['Algorithm', 'MAE ↓', 'RMSE ↓', 'R² ↑', 'Rows'].map((head) => (
              <th
                key={head}
                scope="col"
                className={`px-3 py-2.5 text-left text-[10px] font-semibold uppercase tracking-[0.12em] text-muted ${
                  head !== 'Algorithm' ? 'text-right' : ''
                }`}
              >
                {head}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line/70">
          {Object.entries(validation).map(([name, metric]) => (
            <tr key={name} className={name === selected ? 'bg-emerald-50/60 dark:bg-emerald-500/5' : ''}>
              <td className="px-3 py-2.5 font-medium text-ink">
                {name}
                {name === selected ? (
                  <span className="ml-2 rounded bg-emerald-600 px-1.5 py-0.5 text-[9px] font-semibold text-white">
                    selected
                  </span>
                ) : null}
              </td>
              <td className="px-3 py-2.5 text-right tabular-nums text-muted">{metric.mae?.toFixed?.(6)}</td>
              <td className="px-3 py-2.5 text-right tabular-nums text-muted">{metric.rmse?.toFixed?.(6)}</td>
              <td className="px-3 py-2.5 text-right tabular-nums text-muted">{metric.r2?.toFixed?.(6)}</td>
              <td className="px-3 py-2.5 text-right tabular-nums text-muted">{formatNumber(metric.n)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function BandRow({ level, label }) {
  const meta = CONGESTION_META[level]
  return (
    <div className="flex items-center gap-2.5 rounded-control border border-line px-3 py-2">
      <span className={`status-dot ${meta.dot}`} aria-hidden="true" />
      <span className="text-xs font-medium text-ink">{meta.label}</span>
      <span className="ml-auto text-[11px] tabular-nums text-muted">{label}</span>
    </div>
  )
}

function MethodologySection({ info }) {
  const period = info.period
  return (
    <Collapsible
      title="System pipeline and methodology"
      subtitle="Dataset → preprocessing → storage → training → API → frontend"
      icon={Workflow}
    >
      <div className="grid gap-3 lg:grid-cols-2">
        <PipelineStep icon={Database} title="1 · Dataset sources">
          <strong>SADG export:</strong> {formatNumber(info.dataset?.rows)} rows ×{' '}
          {info.dataset?.columns} columns, {info.dataset?.locations} sensors, 15-minute cadence.{' '}
          <strong>Adjacency CSV:</strong> 36×36 links, display-only. The legacy Metro SQLite pipeline
          remains separate and is not read by these pages.
        </PipelineStep>
        <PipelineStep icon={Boxes} title="2 · Preprocessing">
          The pipeline types the index columns, verifies the 24-column hour one-hot block, derives
          quarter-hour sequencing, and computes train-only threshold cuts (P25 / P60 / P85).
        </PipelineStep>
        <PipelineStep icon={Layers} title="3 · Storage and serving">
          The CSV frame, trained pipeline, adjacency edges and per-split aggregates are cached in
          memory by the FastAPI service; aggregates are computed on demand.
        </PipelineStep>
        <PipelineStep icon={Cpu} title="4 · Training">
          HistGradientBoosting is selected against ridge and random-forest candidates, refit on the
          full train block and scored once on test.
        </PipelineStep>
        <PipelineStep icon={GitBranch} title="5 · API surface">
          <span className="font-mono text-[11px]">/api/ml</span> exposes info, summary, analytics,
          history, samples, predict and model-info. The legacy <span className="font-mono text-[11px]">/api/v1/traffic</span>{' '}
          endpoints remain a separate SQLite-backed pipeline.
        </PipelineStep>
        <PipelineStep icon={Workflow} title="6 · Frontend">
          React, Vite and Recharts call the ML endpoints through <span className="font-mono text-[11px]">mlApi.js</span>.
          All figures shown in the UI are served from the persisted report or computed from dataset
          rows.
        </PipelineStep>
      </div>

      <p className="mt-4 border-t border-line pt-3 text-[11px] text-muted">
        Coverage: train ≈ {period?.train?.days_per_location} days and test ≈{' '}
        {period?.test?.days_per_location} days per sensor. The export contains no calendar dates.
      </p>
    </Collapsible>
  )
}

function PipelineStep({ icon: Icon, title, children }) {
  return (
    <div className="flex gap-3 rounded-control border border-line p-3.5">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-control bg-elevated text-muted">
        <Icon size={15} aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <p className="text-xs font-semibold text-ink">{title}</p>
        <p className="mt-1 text-[11px] leading-5 text-muted">{children}</p>
      </div>
    </div>
  )
}
