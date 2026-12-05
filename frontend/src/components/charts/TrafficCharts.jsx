import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import ChartTooltip from './ChartTooltip'
import { formatIndex, formatIndexCompact, formatNumber } from '../../utils/analytics'

const axisProps = {
  stroke: 'var(--chart-axis)',
  tick: { fill: 'var(--chart-axis)', fontSize: 10 },
  tickLine: false,
  axisLine: false,
}

const chartMargin = { top: 8, right: 12, left: -12, bottom: 0 }

function indexTooltipFormatter(value) {
  return `${formatIndex(value)} index`
}

export function AreaTrendChart({
  data,
  xKey = 'label',
  yKey = 'avgVolume',
  name = 'Average index',
  height = 288,
  tickFormatter,
  color = '#2563eb',
}) {
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={chartMargin}>
          <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
          <XAxis
            dataKey={xKey}
            {...axisProps}
            minTickGap={28}
            tickFormatter={tickFormatter}
            padding={{ left: 8, right: 8 }}
          />
          <YAxis {...axisProps} width={48} tickFormatter={(value) => formatIndexCompact(value)} />
          <Tooltip
            cursor={{ stroke: 'var(--chart-axis)', strokeOpacity: 0.25, strokeWidth: 1 }}
            content={<ChartTooltip formatter={indexTooltipFormatter} />}
          />
          <Area
            type="monotone"
            dataKey={yKey}
            name={name}
            stroke={color}
            strokeWidth={2}
            fill={color}
            fillOpacity={0.08}
            dot={false}
            activeDot={{ r: 4, strokeWidth: 2, stroke: '#ffffff' }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}

export function BarSeriesChart({
  data,
  xKey = 'label',
  yKey = 'avgVolume',
  name = 'Average index',
  height = 288,
  tickFormatter,
  tickInterval = 'preserveStartEnd',
  highlightPeak = false,
  color = '#2563eb',
}) {
  const maxValue = data.length ? Math.max(...data.map((item) => item[yKey] ?? 0)) : 0

  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={chartMargin}>
          <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
          <XAxis
            dataKey={xKey}
            {...axisProps}
            tickFormatter={tickFormatter}
            interval={tickInterval}
            padding={{ left: 8, right: 8 }}
          />
          <YAxis {...axisProps} width={48} tickFormatter={(value) => formatIndexCompact(value)} />
          <Tooltip
            cursor={{ fill: 'rgba(148, 163, 184, 0.10)' }}
            content={<ChartTooltip formatter={indexTooltipFormatter} />}
          />
          <Bar dataKey={yKey} name={name} radius={[3, 3, 0, 0]} fill={color} maxBarSize={36}>
            {highlightPeak
              ? data.map((item) => (
                  <Cell
                    key={`${item[xKey]}-${item[yKey]}`}
                    fill={item[yKey] === maxValue ? color : `${color}45`}
                  />
                ))
              : null}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

export function CongestionPieChart({ data, height = 250 }) {
  const total = data.reduce((sum, item) => sum + item.value, 0)

  return (
    <div>
      <div style={{ height }} className="relative w-full">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Tooltip
              content={
                <ChartTooltip
                  formatter={(value, entry) =>
                    `${formatNumber(value)} obs · ${(entry?.payload?.percentage ?? 0).toFixed(1)}%`
                  }
                />
              }
            />
            <Pie
              data={data}
              dataKey="value"
              nameKey="label"
              innerRadius="62%"
              outerRadius="86%"
              paddingAngle={2}
              stroke="none"
            >
              {data.map((entry) => (
                <Cell key={entry.level} fill={entry.color} />
              ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="metric-value text-2xl">{formatNumber(total)}</span>
          <span className="mt-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
            windows
          </span>
        </div>
      </div>

      <ul className="mt-3 space-y-1.5">
        {data.map((item) => (
          <li key={item.level} className="flex items-center gap-2 text-xs">
            <span
              className="h-2 w-2 shrink-0 rounded-full"
              style={{ backgroundColor: item.color }}
              aria-hidden="true"
            />
            <span className="text-muted">{item.label}</span>
            <span className="ml-auto font-semibold tabular-nums text-ink">
              {total ? `${((item.value / total) * 100).toFixed(1)}%` : '0%'}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
