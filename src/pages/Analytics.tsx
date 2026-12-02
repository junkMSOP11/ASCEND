import { useMemo, useState } from 'react'
import { BarChart3 } from 'lucide-react'
import clsx from 'clsx'
import { ChartCard } from '@/components/charts/ChartCard'
import { PageHeader } from '@/components/layout/PageHeader'
import { Card } from '@/components/ui/Card'
import { Field } from '@/components/ui/Field'
import { ErrorBanner, ListSkeleton } from '@/components/ui/Inputs'
import { listExercises } from '@/lib/data/exercises'
import { listHabitLogs, listHabits } from '@/lib/data/habits'
import { listNutrition } from '@/lib/data/nutrition'
import { listRecovery } from '@/lib/data/recovery'
import { listSessionsWithSets } from '@/lib/data/sessions'
import { buildAnalytics, presetRange, validateRange, type Range } from '@/lib/analytics'
import { fmt1 } from '@/lib/format'
import { useQuery } from '@/lib/hooks/useQuery'
import { useToday } from '@/lib/hooks/useToday'
import { useAuth } from '@/lib/auth/AuthContext'
import { shortDate } from '@/lib/date'

type Preset = 7 | 30 | 90 | 'custom'

export default function Analytics() {
  const today = useToday(); const { profile } = useAuth()
  const [preset, setPreset] = useState<Preset>(30)
  const [custom, setCustom] = useState<Range>(presetRange(30, today))
  const customErr = preset === 'custom' ? validateRange(custom, today) : null
  const range: Range = preset === 'custom' ? (customErr ? presetRange(30, today) : custom) : presetRange(preset, today)

  const q = useQuery(async () => {
    const [exercises, sessions, recovery, nutrition, habits, habitLogs] = await Promise.all([
      listExercises(), listSessionsWithSets(range.from, range.to), listRecovery(range.from, range.to),
      listNutrition(range.from, range.to), listHabits(), listHabitLogs(range.from, range.to),
    ])
    return { exercises, sessions, recovery, nutrition, habits, habitLogs }
  }, [range.from, range.to])

  const a = useMemo(() => q.data ? buildAnalytics({ range, ...q.data }) : null, [q.data, range.from, range.to]) // eslint-disable-line react-hooks/exhaustive-deps
  const weekly = a?.granularity === 'week'
  const per = weekly ? 'per minggu' : 'per hari'
  const goal = profile?.weekly_training_goal

  const presets: { v: Preset; l: string }[] = [{ v: 7, l: '7 hari' }, { v: 30, l: '30 hari' }, { v: 90, l: '90 hari' }, { v: 'custom', l: 'Custom' }]

  return (
    <>
      <PageHeader eyebrow="Analytics" title="Progres" subtitle={`Grafik dari data yang kamu catat sendiri · ${shortDate(range.from)} – ${shortDate(range.to)}`} />
      <div className="mb-6 space-y-3">
        <div role="group" aria-label="Rentang waktu" className="flex flex-wrap gap-2">
          {presets.map(p => (
            <button key={String(p.v)} onClick={() => setPreset(p.v)} aria-pressed={preset === p.v}
              className={clsx('min-h-[44px] rounded-xl border px-4 text-sm font-semibold transition-colors', preset === p.v ? 'border-emerald-500 bg-emerald-500/15 text-emerald-400' : 'border-line bg-surface/80 text-muted hover:text-fg')}>{p.l}</button>))}
        </div>
        {preset === 'custom' && (
          <Card className="grid gap-3 sm:grid-cols-2">
            <Field label="Dari" type="date" value={custom.from} max={today} onChange={e => setCustom(c => ({ ...c, from: e.target.value }))} />
            <Field label="Sampai" type="date" value={custom.to} max={today} onChange={e => setCustom(c => ({ ...c, to: e.target.value }))} error={customErr ?? undefined} />
          </Card>)}
      </div>

      {q.error && <ErrorBanner message={q.error} onRetry={q.reload} />}
      {q.loading && !a ? <ListSkeleton rows={4} /> : a && (
        <>
          <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
            {[
              ['Sesi latihan', String(a.summary.sessions)],
              ['Hari latihan', String(a.summary.trainingDays)],
              ['Rata-rata tidur', a.sleepAvgHours != null ? `${fmt1(a.sleepAvgHours)} jam` : '—'],
              ['Kebiasaan tercapai', a.habitAvg != null ? `${Math.round(a.habitAvg)}%` : '—'],
            ].map(([l, v]) => (
              <Card key={l} className="p-4"><BarChart3 size={16} className="text-emerald-400" aria-hidden /><p className="mt-2 font-display text-3xl font-semibold">{v}</p><p className="label mt-1">{l}</p></Card>))}
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <ChartCard kind="bar" title="Frekuensi latihan" subtitle={`Hari latihan ${per}`} unit="hari" data={a.frequency}
              reference={weekly && goal ? { value: goal, label: `Target ${goal}/mgg` } : undefined} emptyHint="Catat sesi latihan untuk melihat frekuensimu." />
            <ChartCard kind="bar" title="Volume latihan" subtitle={`Total repetisi ${per}`} unit="reps" data={a.volume} emptyHint="Volume dihitung dari repetisi pada set yang kamu catat."
              footer={a.tonnage > 0 ? `Tonase beban pada rentang ini: ${Math.round(a.tonnage)} kg (repetisi × beban).` : undefined} />
            {(['push-up', 'pull-up', 'squat'] as const).map(k => (
              <ChartCard key={k} kind="line" title={`Progres ${a.progress[k].exerciseName ?? k}`} subtitle="Repetisi terbaik per sesi" unit="reps" data={a.progress[k].pts}
                emptyHint={`Catat ${a.progress[k].exerciseName ?? k} di beberapa sesi untuk melihat tren.`} />))}
            <ChartCard kind="line" title="Durasi plank" subtitle="Durasi terlama per sesi" unit="detik" data={a.progress.plank.pts} emptyHint="Catat Plank di beberapa sesi untuk melihat tren." />
            <ChartCard kind="line" title="Konsistensi tidur" subtitle={`Rata-rata jam tidur ${per}`} unit="jam" decimals={1} data={a.sleep} yDomain={[0, 'auto']}
              reference={a.sleepAvgHours != null ? { value: Number(a.sleepAvgHours.toFixed(1)), label: 'Rata-rata' } : undefined} emptyHint="Catat tidur di halaman Recovery."
              footer={a.sleepNights >= 3 && a.sleepVarMinutes != null ? `Variasi durasi tidur ±${Math.round(a.sleepVarMinutes)} menit dari ${a.sleepNights} malam. Makin kecil, makin teratur.` : a.sleepNights > 0 ? 'Catat minimal 3 malam untuk melihat variasi tidur.' : undefined} />
            <ChartCard kind="bar" title="Penyelesaian kebiasaan" subtitle={`Persentase kebiasaan aktif yang tercapai ${per}`} unit="%" data={a.habit} yDomain={[0, 100]} emptyHint="Centang kebiasaan di halaman Habits." />
            <ChartCard kind="bar" title="Konsistensi nutrisi" subtitle={`Rata-rata waktu makan tercatat ${per} (maks. 4)`} unit="waktu makan" decimals={1} data={a.nutrition} yDomain={[0, 4]}
              emptyHint="Catat makanan di halaman Nutrition."
              footer={`Ini hanya mengukur keteraturan pencatatan, bukan jumlah kalori. Hari tercatat: ${a.nutritionDaysLogged}.`} />
            {a.weight.length > 0 && (
              <ChartCard kind="line" title="Berat badan (opsional)" subtitle="Hanya sebagai catatan pribadi" unit="kg" decimals={1} data={a.weight}
                emptyHint="" footer="Berat badan bukan indikator utama kebugaran. Fokus pada kekuatan, energi, tidur, dan konsistensi." />)}
          </div>
        </>)}
    </>
  )
}
