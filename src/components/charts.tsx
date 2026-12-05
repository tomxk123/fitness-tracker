import type { ReactNode } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

export interface SeriesDef {
  key: string
  label: string
  color: string
  dashed?: boolean
}

type Row = Record<string, string | number | null | undefined>

interface BaseProps {
  data: Row[]
  x: string
  series: SeriesDef[]
  height?: number
  xFormat?: (v: string) => string
  yFormat?: (v: number) => string
  valueFormat?: (v: number, key: string) => string
  yDomain?: [number | string, number | string]
  reference?: { y: number; label: string }
  reversedY?: boolean
}

function TooltipBox({ active, payload, label, xFormat, valueFormat }: {
  active?: boolean
  payload?: { dataKey: string; name: string; value: number; color: string }[]
  label?: string
  xFormat?: (v: string) => string
  valueFormat?: (v: number, key: string) => string
}): ReactNode {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs shadow-md dark:border-zinc-700 dark:bg-zinc-900">
      <div className="mb-1 font-medium">{xFormat && label ? xFormat(String(label)) : label}</div>
      {payload.map((p) => (
        <div key={p.dataKey} className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full" style={{ background: p.color }} />
          <span className="text-zinc-500 dark:text-zinc-400">{p.name}</span>
          <span className="ml-auto pl-3 font-medium tabular-nums">
            {p.value == null ? '-' : valueFormat ? valueFormat(p.value, p.dataKey) : p.value.toLocaleString('ko-KR')}
          </span>
        </div>
      ))}
    </div>
  )
}

const axisProps = { tickLine: false, axisLine: false, tickMargin: 6 } as const

export function LineSeries({ data, x, series, height = 220, xFormat, yFormat, valueFormat, yDomain, reference, reversedY }: BaseProps) {
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
          <CartesianGrid vertical={false} strokeDasharray="0" />
          <XAxis dataKey={x} tickFormatter={xFormat} {...axisProps} minTickGap={16} />
          <YAxis
            {...axisProps}
            width={52}
            domain={yDomain ?? ['auto', 'auto']}
            tickFormatter={yFormat ?? ((v: number) => String(+v.toFixed(1)))}
            reversed={reversedY}
            allowDecimals
          />
          <Tooltip
            cursor={{ stroke: 'var(--text-2)', strokeWidth: 1, strokeDasharray: '3 3' }}
            content={(p) => <TooltipBox {...(p as object)} xFormat={xFormat} valueFormat={valueFormat} />}
          />
          {series.length > 1 && <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12, color: 'var(--text-2)' }} />}
          {reference && (
            <ReferenceLine y={reference.y} ifOverflow="extendDomain" stroke="var(--text-2)" strokeDasharray="4 4" label={{ value: reference.label, position: 'insideTopRight', fontSize: 11, fill: 'var(--text-2)' }} />
          )}
          {series.map((s) => (
            <Line
              key={s.key}
              type="linear"
              dataKey={s.key}
              name={s.label}
              stroke={s.color}
              strokeWidth={2}
              strokeDasharray={s.dashed ? '5 4' : undefined}
              dot={{ r: 3.5, strokeWidth: 2, stroke: 'var(--surface)', fill: s.color }}
              activeDot={{ r: 5, strokeWidth: 2, stroke: 'var(--surface)' }}
              connectNulls
              isAnimationActive={false}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}

export function BarSeries({ data, x, series, height = 220, xFormat, yFormat, valueFormat, reference }: BaseProps) {
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }} barGap={2}>
          <CartesianGrid vertical={false} />
          <XAxis dataKey={x} tickFormatter={xFormat} {...axisProps} minTickGap={8} />
          <YAxis {...axisProps} width={52} tickFormatter={yFormat} allowDecimals={false} />
          <Tooltip
            cursor={{ fill: 'var(--grid)', opacity: 0.4 }}
            content={(p) => <TooltipBox {...(p as object)} xFormat={xFormat} valueFormat={valueFormat} />}
          />
          {series.length > 1 && <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12, color: 'var(--text-2)' }} />}
          {reference && <ReferenceLine y={reference.y} ifOverflow="extendDomain" stroke="var(--text-2)" strokeDasharray="4 4" label={{ value: reference.label, position: 'insideTopRight', fontSize: 11, fill: 'var(--text-2)' }} />}
          {series.map((s) => (
            <Bar key={s.key} dataKey={s.key} name={s.label} fill={s.color} radius={[4, 4, 0, 0]} maxBarSize={36} isAnimationActive={false} />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
