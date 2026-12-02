/** Agregasi data untuk halaman Analytics. Murni (tanpa I/O) agar mudah diuji. */
import { addDays, dateRange, daysBetween, shortDate, weekStart } from '@/lib/date'
import {
  avg, nutritionByDay, progression, sessionVolume, stdev, sum, habitDayRate, type SessionWithSets,
} from '@/lib/stats'
import type { Exercise, HabitDefinition, HabitLog, NutritionLog, RecoveryLog } from '@/types/domain'

export interface Range { from: string; to: string }
export type Granularity = 'day' | 'week'
export interface Pt { label: string; value: number | null; hint?: string }

export const MAX_RANGE_DAYS = 366

export function presetRange(days: number, today: string): Range {
  return { from: addDays(today, -(days - 1)), to: today }
}

/** Mengembalikan pesan error untuk rentang custom, atau null bila valid. */
export function validateRange(r: Range, today: string): string | null {
  if (!r.from || !r.to) return 'Isi tanggal mulai dan akhir.'
  if (r.from > r.to) return 'Tanggal mulai harus sebelum tanggal akhir.'
  if (r.to > today) return 'Tanggal akhir tidak boleh di masa depan.'
  if (daysBetween(r.from, r.to) + 1 > MAX_RANGE_DAYS) return `Rentang maksimal ${MAX_RANGE_DAYS} hari.`
  return null
}

export const granularityFor = (r: Range): Granularity => (daysBetween(r.from, r.to) + 1 <= 14 ? 'day' : 'week')

interface Bucket { key: string; label: string; dates: string[] }

export function buckets(r: Range, g: Granularity): Bucket[] {
  const all = dateRange(r.from, r.to)
  if (g === 'day') return all.map(d => ({ key: d, label: shortDate(d), dates: [d] }))
  const m = new Map<string, string[]>()
  for (const d of all) {
    const k = weekStart(d)
    m.set(k, [...(m.get(k) ?? []), d])
  }
  return [...m.entries()].map(([k, dates]) => ({ key: k, label: shortDate(k < r.from ? r.from : k), dates }))
}

export interface AnalyticsInput {
  range: Range
  exercises: Exercise[]
  sessions: SessionWithSets[]
  recovery: RecoveryLog[]
  nutrition: NutritionLog[]
  habits: HabitDefinition[]
  habitLogs: HabitLog[]
}

export interface AnalyticsResult {
  granularity: Granularity
  frequency: Pt[]
  volume: Pt[]
  tonnage: number
  progress: Record<'push-up' | 'pull-up' | 'squat' | 'plank', { exerciseName: string | null; pts: Pt[] }>
  sleep: Pt[]
  sleepAvgHours: number | null
  sleepVarMinutes: number | null
  sleepNights: number
  habit: Pt[]
  habitAvg: number | null
  nutrition: Pt[]
  nutritionDaysLogged: number
  weight: Pt[]
  summary: { sessions: number; trainingDays: number }
}

const findEx = (exs: Exercise[], name: string) => exs.find(e => e.name.toLowerCase() === name)

export function buildAnalytics(i: AnalyticsInput): AnalyticsResult {
  const g = granularityFor(i.range)
  const bs = buckets(i.range, g)
  const inRange = (d: string) => d >= i.range.from && d <= i.range.to
  const sessions = i.sessions.filter(s => inRange(s.performed_on))
  const recovery = i.recovery.filter(r => inRange(r.log_date))
  const nutrition = i.nutrition.filter(n => inRange(n.logged_on))

  const frequency = bs.map(b => ({
    label: b.label,
    value: new Set(sessions.filter(s => b.dates.includes(s.performed_on)).map(s => s.performed_on)).size,
  }))
  const volume = bs.map(b => ({
    label: b.label,
    value: sum(sessions.filter(s => b.dates.includes(s.performed_on)).map(s => sessionVolume(s.sets).reps)),
  }))
  const tonnage = sum(sessions.map(s => sessionVolume(s.sets).tonnage))

  const prog = (name: string, metric: 'reps' | 'duration') => {
    const ex = findEx(i.exercises, name)
    return {
      exerciseName: ex?.name ?? null,
      pts: ex ? progression(sessions, ex.id, metric).map(p => ({ label: shortDate(p.date), value: p.value })) : [],
    }
  }

  const sleepByDate = new Map(recovery.filter(r => r.sleep_minutes != null).map(r => [r.log_date, (r.sleep_minutes as number) / 60]))
  const sleep = bs.map(b => {
    const v = b.dates.map(d => sleepByDate.get(d)).filter((x): x is number => x != null)
    return { label: b.label, value: v.length ? avg(v) : null }
  })
  const nightsMin = [...sleepByDate.values()].map(h => h * 60)

  const habitDays = new Map(dateRange(i.range.from, i.range.to).map(d => [d, habitDayRate(i.habits, i.habitLogs, d)]))
  const habit = bs.map(b => {
    const v = b.dates.map(d => habitDays.get(d)).filter((x): x is number => x != null)
    return { label: b.label, value: v.length ? avg(v)! * 100 : null }
  })
  const allRates = [...habitDays.values()].filter((x): x is number => x != null)

  const nd = nutritionByDay(nutrition)
  const nutri = bs.map(b => ({ label: b.label, value: avg(b.dates.map(d => nd.get(d)?.meals ?? 0)) }))

  const weight = recovery.filter(r => r.body_weight_kg != null).sort((a, b) => a.log_date.localeCompare(b.log_date))
    .map(r => ({ label: shortDate(r.log_date), value: Number(r.body_weight_kg) }))

  return {
    granularity: g, frequency, volume, tonnage,
    progress: { 'push-up': prog('push-up', 'reps'), 'pull-up': prog('pull-up', 'reps'), squat: prog('squat', 'reps'), plank: prog('plank', 'duration') },
    sleep, sleepAvgHours: avg([...sleepByDate.values()]), sleepVarMinutes: stdev(nightsMin), sleepNights: sleepByDate.size,
    habit, habitAvg: allRates.length ? avg(allRates)! * 100 : null,
    nutrition: nutri, nutritionDaysLogged: nd.size,
    weight,
    summary: { sessions: sessions.length, trainingDays: new Set(sessions.map(s => s.performed_on)).size },
  }
}
