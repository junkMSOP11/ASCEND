import { useState, type ReactNode } from 'react'
import { Table2, LineChart as LineIcon } from 'lucide-react'
import {
  Bar, BarChart, CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'

/** Palet grafik (permukaan gelap #141416). Satu hue per grafik; identitas tidak bergantung warna saja. */
export const CHART = {
  series: '#34D399', // emerald-400
  grid: 'rgba(255,255,255,0.06)',
  axis: '#A1A1AA',
  ref: '#FBBF24',
}

export interface Point { label: string; value: number | null; hint?: string }

interface Props {
  title: string
  subtitle?: string
  unit?: string
  data: Point[]
  kind: 'line' | 'bar'
  /** Garis acuan opsional (mis. target mingguan / rata-rata). */
  reference?: { value: number; label: string }
  yDomain?: [number | 'auto', number | 'auto']
  emptyHint: string
  decimals?: number
  footer?: ReactNode
}

function TooltipBox({ active, payload, unit, decimals = 0 }: { active?: boolean; payload?: { payload: Point }[]; unit?: string; decimals?: number }) {
  if (!active || !payload?.length) return null
  const p = payload[0].payload
  return (
    <div className="rounded-lg border border-line bg-raised px-3 py-2 text-xs shadow-xl">
      <p className="text-muted">{p.label}</p>
      <p className="mt-0.5 text-sm font-semibold text-fg">{p.value == null ? '—' : p.value.toFixed(decimals).replace('.', ',')} {unit}</p>
      {p.hint && <p className="mt-0.5 text-muted">{p.hint}</p>}
    </div>
  )
}

export function ChartCard({ title, subtitle, unit = '', data, kind, reference, yDomain, emptyHint, decimals = 0, footer }: Props) {
  const [table, setTable] = useState(false)
  const hasData = data.some(d => d.value != null)
  const tickEvery = Math.max(0, Math.ceil(data.length / 7) - 1)
  return (
    <Card>
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <h3 className="label">{title}</h3>
          {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
        </div>
        {hasData && (
          <button onClick={() => setTable(t => !t)} aria-pressed={table} aria-label={table ? 'Tampilkan grafik' : 'Tampilkan tabel'}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-line text-muted hover:text-fg">
            {table ? <LineIcon size={16} aria-hidden /> : <Table2 size={16} aria-hidden />}
          </button>
        )}
      </div>

      {!hasData ? (
        <EmptyState icon={LineIcon} title="Belum ada data" hint={emptyHint} />
      ) : table ? (
        <div className="max-h-64 overflow-auto rounded-lg border border-line">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-raised text-left text-xs text-muted"><tr><th className="px-3 py-2">Periode</th><th className="px-3 py-2 text-right">{unit || 'Nilai'}</th></tr></thead>
            <tbody>{data.map((d, i) => (
              <tr key={i} className="border-t border-line"><td className="px-3 py-2">{d.label}</td>
                <td className="px-3 py-2 text-right tabular-nums">{d.value == null ? '—' : d.value.toFixed(decimals).replace('.', ',')}</td></tr>))}</tbody>
          </table>
        </div>
      ) : (
        <div className="h-56 w-full" role="img" aria-label={`${title}: grafik ${kind === 'line' ? 'garis' : 'batang'} ${data.length} titik`}>
          <ResponsiveContainer width="100%" height="100%">
            {kind === 'line' ? (
              <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -18 }}>
                <CartesianGrid stroke={CHART.grid} vertical={false} />
                <XAxis dataKey="label" tick={{ fill: CHART.axis, fontSize: 11 }} tickLine={false} axisLine={false} interval={tickEvery} />
                <YAxis tick={{ fill: CHART.axis, fontSize: 11 }} tickLine={false} axisLine={false} domain={yDomain ?? ['auto', 'auto']} allowDecimals={decimals > 0} />
                <Tooltip content={<TooltipBox unit={unit} decimals={decimals} />} cursor={{ stroke: CHART.axis, strokeDasharray: '3 3' }} />
                {reference && <ReferenceLine y={reference.value} stroke={CHART.ref} strokeDasharray="4 4" label={{ value: reference.label, fill: CHART.ref, fontSize: 11, position: 'insideTopRight' }} />}
                <Line type="monotone" dataKey="value" stroke={CHART.series} strokeWidth={2} connectNulls
                  dot={{ r: 4, fill: CHART.series, stroke: '#141416', strokeWidth: 2 }} activeDot={{ r: 6, stroke: '#141416', strokeWidth: 2 }} />
              </LineChart>
            ) : (
              <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -18 }} barCategoryGap="22%">
                <CartesianGrid stroke={CHART.grid} vertical={false} />
                <XAxis dataKey="label" tick={{ fill: CHART.axis, fontSize: 11 }} tickLine={false} axisLine={false} interval={tickEvery} />
                <YAxis tick={{ fill: CHART.axis, fontSize: 11 }} tickLine={false} axisLine={false} domain={yDomain ?? [0, 'auto']} allowDecimals={decimals > 0} />
                <Tooltip content={<TooltipBox unit={unit} decimals={decimals} />} cursor={{ fill: 'rgba(255,255,255,0.04)' }} />
                {reference && <ReferenceLine y={reference.value} stroke={CHART.ref} strokeDasharray="4 4" label={{ value: reference.label, fill: CHART.ref, fontSize: 11, position: 'insideTopRight' }} />}
                <Bar dataKey="value" fill={CHART.series} radius={[4, 4, 0, 0]} maxBarSize={28} />
              </BarChart>
            )}
          </ResponsiveContainer>
        </div>
      )}
      {footer && <div className="mt-3 text-sm text-muted">{footer}</div>}
    </Card>
  )
}
