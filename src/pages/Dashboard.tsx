import { useMemo } from 'react'
import { Activity, Apple, CalendarDays, Dumbbell, Flame, History, Moon, Plus, Sparkles, type LucideIcon } from 'lucide-react'
import clsx from 'clsx'
import { Link } from 'react-router-dom'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { Badge, ErrorBanner } from '@/components/ui/Inputs'
import { Skeleton } from '@/components/ui/Skeleton'
import { useAuth } from '@/lib/auth/AuthContext'
import { listHabitLogs, listHabits } from '@/lib/data/habits'
import { listNutrition, mealLabel } from '@/lib/data/nutrition'
import { listPlans } from '@/lib/data/plans'
import { listRecommendations } from '@/lib/data/recommendations'
import { listRecovery } from '@/lib/data/recovery'
import { listSessions } from '@/lib/data/sessions'
import { addDays, dateRange, formatMinutes, greeting, isoWeekday, longDate, shortDate, WEEKDAY_LABELS, WEEKDAY_NAMES } from '@/lib/date'
import { useQuery } from '@/lib/hooks/useQuery'
import { useToday } from '@/lib/hooks/useToday'
import { recoveryReminders, recoveryStatus, sessionsThisWeek } from '@/lib/stats'
import { REC_CATEGORIES } from '@/lib/data/recommendations'

interface Activity { id: string; icon: LucideIcon; text: string; date: string; at: string }

export default function Dashboard() {
  const { profile, user } = useAuth()
  const today = useToday()
  const name = profile?.display_name || user?.email?.split('@')[0] || 'Atlet'
  const from = addDays(today, -13)

  const q = useQuery(async () => {
    const [plans, sessions, recovery, nutrition, habits, habitLogs, recs] = await Promise.all([
      listPlans(), listSessions(from, today), listRecovery(from, today), listNutrition(from, today),
      listHabits(), listHabitLogs(addDays(today, -6), today), listRecommendations(),
    ])
    return { ...plans, sessions, recovery, nutrition, habits, habitLogs, recs }
  }, [today])
  const d = q.data

  const view = useMemo(() => {
    if (!d) return null
    const todayRec = d.recovery.find(r => r.log_date === today)
    const week = sessionsThisWeek(d.sessions, today)
    const weekDates = dateRange(addDays(today, -(isoWeekday(today) - 1)), addDays(today, -(isoWeekday(today) - 1) + 6))
    const active = d.habits.filter(h => !h.is_archived)
    const doneHabits = active.filter(h => (d.habitLogs.find(l => l.habit_id === h.id && l.log_date === today)?.completed_count ?? 0) >= h.target_per_day).length
    const todayMeals = d.nutrition.filter(n => n.logged_on === today)
    const todaySessions = d.sessions.filter(s => s.performed_on === today)
    const planName = new Map(d.plans.map(p => [p.id, p.name]))

    const schedule = d.plans.filter(p => p.weekdays.length).flatMap(p => p.weekdays.map(w => ({ plan: p, w })))
      .map(x => ({ ...x, delta: (x.w - isoWeekday(today) + 7) % 7 })).sort((a, b) => a.delta - b.delta).slice(0, 4)

    const acts: Activity[] = [
      ...d.sessions.map(s => ({ id: 's' + s.id, icon: Dumbbell, text: `Latihan${s.plan_id ? ` · ${planName.get(s.plan_id) ?? ''}` : ''}`, date: s.performed_on, at: s.created_at })),
      ...d.nutrition.map(n => ({ id: 'n' + n.id, icon: Apple, text: `${mealLabel(n.meal)}: ${n.food_name}`, date: n.logged_on, at: n.created_at })),
      ...d.recovery.map(r => ({ id: 'r' + r.id, icon: Moon, text: `Pemulihan · tidur ${formatMinutes(r.sleep_minutes)}`, date: r.log_date, at: r.created_at })),
      ...d.recs.map(r => ({ id: 'a' + r.id, icon: Sparkles, text: `Rekomendasi: ${r.title}`, date: r.created_at.slice(0, 10), at: r.created_at })),
    ].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 8)

    const sleepWeek = dateRange(addDays(today, -6), today).map(dt => ({ date: dt, min: d.recovery.find(r => r.log_date === dt)?.sleep_minutes ?? null }))
    return {
      todayRec, week, weekDates, active, doneHabits, todayMeals, todaySessions, schedule, acts, sleepWeek,
      status: recoveryStatus(todayRec), reminders: recoveryReminders(d.recovery, d.sessions, today),
      activeRecs: d.recs.filter(r => r.status === 'active'), pendingRecs: d.recs.filter(r => r.status === 'pending').length,
    }
  }, [d, today])

  const goal = profile?.weekly_training_goal ?? 3
  const loading = q.loading && !d

  return (
    <>
      <PageHeader eyebrow={longDate()} title={`${greeting()}, ${name}`}
        subtitle="Ringkasan hari ini. Catat satu hal kecil — konsistensi dibangun dari situ."
        action={<Link to="/training"><Button><Plus size={16} aria-hidden />Mulai latihan</Button></Link>} />
      {q.error && <ErrorBanner message={q.error} onRetry={q.reload} />}

      <div className="grid gap-4 md:grid-cols-6">
        <Card className="md:col-span-6">
          <CardHeader icon={Activity} title="Aktivitas hari ini" />
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {[
              { l: 'Latihan', i: Dumbbell, v: view ? String(view.todaySessions.length) : null, to: '/training' },
              { l: 'Tidur', i: Moon, v: view ? (view.todayRec?.sleep_minutes != null ? formatMinutes(view.todayRec.sleep_minutes) : null) : null, to: '/recovery' },
              { l: 'Makan tercatat', i: Apple, v: view ? String(view.todayMeals.length) : null, to: '/nutrition' },
              { l: 'Kebiasaan', i: Flame, v: view && view.active.length ? `${view.doneHabits}/${view.active.length}` : null, to: '/habits' },
            ].map(({ l, i: Icon, v, to }) => (
              <Link key={l} to={to} className="rounded-xl border border-line bg-raised/60 p-4 transition-colors hover:border-emerald-500/50">
                <Icon size={16} className="text-emerald-400" aria-hidden />
                {loading ? <Skeleton className="mt-3 h-9 w-16" /> : <p className={clsx('mt-3 font-display text-3xl font-semibold', v == null && 'text-muted')}>{v ?? '—'}</p>}
                <p className="label mt-1">{l}</p>
              </Link>))}
          </div>
        </Card>

        <Card className="md:col-span-3">
          <CardHeader icon={CalendarDays} title="Jadwal latihan" />
          {loading ? <Skeleton className="h-24" /> : !view || view.schedule.length === 0 ? (
            <EmptyState icon={Dumbbell} title="Belum ada jadwal" hint="Buat workout plan dan pilih hari latihan di Training." action={<Link to="/training"><Button variant="secondary">Buka Training</Button></Link>} />
          ) : (
            <ul className="divide-y divide-line">{view.schedule.map(({ plan, w, delta }) => (
              <li key={plan.id + w} className="flex items-center justify-between py-3">
                <div><p className="font-semibold">{plan.name}</p><p className="text-sm text-muted">{WEEKDAY_NAMES[w - 1]}</p></div>
                <Badge tone={delta === 0 ? 'good' : 'muted'}>{delta === 0 ? 'Hari ini' : delta === 1 ? 'Besok' : `${delta} hari lagi`}</Badge>
              </li>))}</ul>)}
        </Card>

        <Card className="md:col-span-3">
          <CardHeader icon={Moon} title="Status pemulihan" />
          {loading ? <Skeleton className="h-24" /> : !view?.todayRec ? (
            <EmptyState icon={Moon} title="Belum ada catatan pemulihan hari ini" hint="Catat tidur dan energi untuk melihat status pemulihanmu." action={<Link to="/recovery"><Button variant="secondary">Catat pemulihan</Button></Link>} />
          ) : (
            <div>
              {view.status && <Badge tone={view.status.tone === 'good' ? 'good' : view.status.tone === 'ok' ? 'muted' : 'warn'}>{view.status.label}</Badge>}
              <div className="mt-3 grid grid-cols-3 gap-3 text-center">
                {[['Kualitas tidur', view.todayRec.sleep_quality], ['Energi', view.todayRec.energy], ['Kelelahan', view.todayRec.fatigue]].map(([l, v]) => (
                  <div key={l as string} className="rounded-xl border border-line bg-raised/60 p-3"><p className="font-display text-2xl font-semibold">{v ?? '—'}<span className="text-sm text-muted">/5</span></p><p className="text-xs text-muted">{l}</p></div>))}
              </div>
              {view.todayRec.is_rest_day && <p className="mt-3 text-sm text-muted">Hari ini ditandai sebagai hari istirahat.</p>}
            </div>)}
          {view?.reminders.filter(r => r.tone === 'warn').slice(0, 1).map(r => <p key={r.id} className="mt-3 rounded-lg border border-warn/30 bg-warn/10 p-3 text-sm">{r.text}</p>)}
        </Card>

        <Card className="md:col-span-2">
          <CardHeader icon={Apple} title="Catatan nutrisi" />
          {loading ? <Skeleton className="h-24" /> : !view || view.todayMeals.length === 0 ? (
            <EmptyState icon={Apple} title="Belum ada catatan makan" hint="Catat makan pertamamu hari ini." action={<Link to="/nutrition"><Button variant="secondary">Catat makan</Button></Link>} />
          ) : (
            <ul className="space-y-2 text-sm">{view.todayMeals.slice(0, 5).map(n => <li key={n.id} className="flex justify-between gap-2"><span className="truncate">{n.food_name}</span><span className="shrink-0 text-muted">{mealLabel(n.meal)}</span></li>)}
              {view.todayMeals.length > 5 && <li className="text-muted">+{view.todayMeals.length - 5} lainnya</li>}</ul>)}
        </Card>

        <Card className="md:col-span-2">
          <CardHeader icon={Moon} title="Jam tidur" />
          {loading ? <Skeleton className="h-24" /> : !view || view.sleepWeek.every(s => s.min == null) ? (
            <EmptyState icon={Moon} title="Belum ada data tidur" hint="Catat semalam kamu tidur berapa jam." />
          ) : (
            <div>
              <div className="flex h-24 items-end gap-1.5" role="img" aria-label="Jam tidur 7 hari terakhir">
                {view.sleepWeek.map(s => (
                  <div key={s.date} className="flex h-full flex-1 flex-col items-center justify-end gap-1" title={`${shortDate(s.date)}: ${formatMinutes(s.min)}`}>
                    <span className={clsx('w-full rounded-t', s.min == null ? 'h-1 bg-line' : 'bg-emerald-500')} style={s.min != null ? { height: `${Math.min(100, (s.min / 600) * 100)}%` } : undefined} />
                    <span className="text-[10px] text-muted">{WEEKDAY_LABELS[isoWeekday(s.date) - 1][0]}</span>
                  </div>))}
              </div>
              <p className="mt-2 text-sm text-muted">Semalam: <span className="font-semibold text-fg">{formatMinutes(view.todayRec?.sleep_minutes)}</span></p>
            </div>)}
        </Card>

        <Card className="md:col-span-2">
          <CardHeader icon={Flame} title="Konsistensi mingguan" />
          {loading ? <Skeleton className="h-24" /> : view && (
            <>
              <div className="flex justify-between gap-1 pt-2" role="img" aria-label={`${view.week.days.size} hari latihan minggu ini`}>
                {view.weekDates.map(dt => {
                  const on = view.week.days.has(dt)
                  return <div key={dt} className="flex flex-1 flex-col items-center gap-2"><span className={clsx('h-10 w-full max-w-[34px] rounded-lg border', on ? 'border-emerald-500 bg-emerald-500/80' : dt === today ? 'border-emerald-500/50 bg-raised' : 'border-line bg-raised')} />
                    <span className="text-xs text-muted">{WEEKDAY_LABELS[isoWeekday(dt) - 1][0]}</span></div>
                })}
              </div>
              <p className="mt-3 text-center text-sm text-muted">{view.week.count === 0 ? 'Belum ada latihan minggu ini.' : `${view.week.count} sesi dari target ${goal} minggu ini.`}</p>
            </>)}
        </Card>

        <Card className="md:col-span-3">
          <CardHeader icon={Sparkles} title="Rekomendasi AI Coach" />
          {loading ? <Skeleton className="h-24" /> : !view || view.activeRecs.length === 0 ? (
            <EmptyState icon={Sparkles} title="Belum ada rekomendasi aktif" hint={view?.pendingRecs ? `${view.pendingRecs} rekomendasi menunggu keputusanmu.` : 'Ekspor laporan, minta saran ke AI eksternal, lalu impor di AI Coach.'}
              action={<Link to="/ai-coach"><Button variant="secondary">Buka AI Coach</Button></Link>} />
          ) : (
            <ul className="space-y-3">{view.activeRecs.slice(0, 3).map(r => (
              <li key={r.id} className="rounded-xl border border-line bg-raised/50 p-3"><div className="flex items-center justify-between gap-2"><p className="font-semibold">{r.title}</p><Badge tone="good">{REC_CATEGORIES.find(c => c.value === r.category)?.label}</Badge></div>
                <p className="mt-1 line-clamp-2 text-sm text-muted">{r.body}</p></li>))}</ul>)}
        </Card>

        <Card className="md:col-span-3">
          <CardHeader icon={History} title="Riwayat terbaru" />
          {loading ? <Skeleton className="h-24" /> : !view || view.acts.length === 0 ? (
            <EmptyState icon={History} title="Belum ada riwayat" hint="Aktivitas yang kamu catat akan muncul di sini." />
          ) : (
            <ul className="divide-y divide-line">{view.acts.map(a => (
              <li key={a.id} className="flex items-center gap-3 py-2.5"><a.icon size={16} className="shrink-0 text-emerald-400" aria-hidden /><span className="min-w-0 flex-1 truncate text-sm">{a.text}</span><span className="shrink-0 text-xs text-muted">{shortDate(a.date)}</span></li>))}</ul>)}
        </Card>
      </div>
    </>
  )
}
