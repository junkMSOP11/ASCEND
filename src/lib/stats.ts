/** Fungsi murni untuk agregasi data (diuji di src/lib/stats.test.ts). */
import { addDays, daysBetween, isoWeekday, weekStart } from '@/lib/date'
import type {
  HabitDefinition, HabitLog, NutritionLog, RecoveryLog, WorkoutSession, WorkoutSet,
} from '@/types/domain'

export interface SessionWithSets extends WorkoutSession { sets: WorkoutSet[] }

export const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0)
export const avg = (xs: number[]) => (xs.length ? sum(xs) / xs.length : null)
export function stdev(xs: number[]): number | null {
  if (xs.length < 2) return null
  const m = sum(xs) / xs.length
  return Math.sqrt(sum(xs.map(x => (x - m) ** 2)) / xs.length)
}

// ─── Latihan ───────────────────────────────────────────────────────────────
export interface PersonalRecord {
  exercise_id: string
  bestReps: { value: number; date: string; load: number | null } | null
  bestDuration: { value: number; date: string } | null
  bestLoad: { value: number; reps: number | null; date: string } | null
}

export function computeRecords(sessions: SessionWithSets[]): Map<string, PersonalRecord> {
  const out = new Map<string, PersonalRecord>()
  for (const s of sessions) {
    for (const set of s.sets) {
      const r = out.get(set.exercise_id) ?? { exercise_id: set.exercise_id, bestReps: null, bestDuration: null, bestLoad: null }
      if (set.reps != null && set.reps > 0 && (!r.bestReps || set.reps > r.bestReps.value ||
        (set.reps === r.bestReps.value && s.performed_on > r.bestReps.date))) {
        r.bestReps = { value: set.reps, date: s.performed_on, load: set.load_kg }
      }
      if (set.duration_seconds != null && set.duration_seconds > 0 && (!r.bestDuration || set.duration_seconds > r.bestDuration.value)) {
        r.bestDuration = { value: set.duration_seconds, date: s.performed_on }
      }
      if (set.load_kg != null && set.load_kg > 0 && (!r.bestLoad || set.load_kg > r.bestLoad.value)) {
        r.bestLoad = { value: set.load_kg, reps: set.reps, date: s.performed_on }
      }
      out.set(set.exercise_id, r)
    }
  }
  return out
}

export interface ProgressPoint { date: string; value: number }

/** Nilai terbaik per tanggal latihan untuk satu exercise. metric: reps | duration | load */
export function progression(sessions: SessionWithSets[], exerciseId: string, metric: 'reps' | 'duration' | 'load'): ProgressPoint[] {
  const byDate = new Map<string, number>()
  for (const s of sessions) {
    for (const set of s.sets) {
      if (set.exercise_id !== exerciseId) continue
      const v = metric === 'reps' ? set.reps : metric === 'duration' ? set.duration_seconds : set.load_kg
      if (v == null || v <= 0) continue
      byDate.set(s.performed_on, Math.max(byDate.get(s.performed_on) ?? 0, v))
    }
  }
  return [...byDate.entries()].map(([date, value]) => ({ date, value })).sort((a, b) => a.date.localeCompare(b.date))
}

export function sessionVolume(sets: WorkoutSet[]): { reps: number; tonnage: number; seconds: number } {
  let reps = 0, tonnage = 0, seconds = 0
  for (const s of sets) {
    reps += s.reps ?? 0
    seconds += s.duration_seconds ?? 0
    if (s.reps && s.load_kg) tonnage += s.reps * s.load_kg
  }
  return { reps, tonnage, seconds }
}

/** Jumlah hari berbeda yang memiliki sesi latihan dalam minggu (Senin–Minggu) yang memuat `date`. */
export function sessionsThisWeek(sessions: WorkoutSession[], date: string): { count: number; days: Set<string> } {
  const start = weekStart(date)
  const end = addDays(start, 6)
  const days = new Set(sessions.filter(s => s.performed_on >= start && s.performed_on <= end).map(s => s.performed_on))
  return { count: sessions.filter(s => s.performed_on >= start && s.performed_on <= end).length, days }
}

/** Bucket mingguan (awal minggu Senin) untuk rentang tanggal. */
export function weeklyBuckets(from: string, to: string): string[] {
  const out: string[] = []
  for (let w = weekStart(from); w <= to; w = addDays(w, 7)) out.push(w)
  return out
}

// ─── Tidur & pemulihan ─────────────────────────────────────────────────────
export function sleepHours(log: RecoveryLog): number | null {
  return log.sleep_minutes != null ? log.sleep_minutes / 60 : null
}

/** Durasi tidur (menit) dari jam tidur & bangun. Bila bangun ≤ tidur dianggap melewati tengah malam. */
export function sleepMinutesFromTimes(bed: string, wake: string): number | null {
  const m = (t: string) => {
    const [h, mi] = t.split(':').map(Number)
    return Number.isFinite(h) && Number.isFinite(mi) ? h * 60 + mi : null
  }
  const b = m(bed), w = m(wake)
  if (b == null || w == null) return null
  let d = w - b
  if (d <= 0) d += 24 * 60
  return d
}

export interface Reminder { id: string; tone: 'info' | 'warn'; text: string }

export function recoveryReminders(
  recovery: RecoveryLog[], sessions: WorkoutSession[], today: string,
): Reminder[] {
  const out: Reminder[] = []
  const byDate = new Map(recovery.map(r => [r.log_date, r]))
  const todayLog = byDate.get(today)
  if (!todayLog) out.push({ id: 'log-today', tone: 'info', text: 'Belum ada catatan pemulihan hari ini. Catat tidur dan kondisi tubuhmu.' })

  const recent = recovery
    .filter(r => r.sleep_minutes != null && daysBetween(r.log_date, today) >= 0 && daysBetween(r.log_date, today) < 7)
    .sort((a, b) => b.log_date.localeCompare(a.log_date)).slice(0, 3)
  if (recent.length >= 2) {
    const a = avg(recent.map(r => (r.sleep_minutes as number) / 60)) as number
    if (a < 7) out.push({
      id: 'short-sleep', tone: 'warn',
      text: `Rata-rata tidurmu ${a.toFixed(1)} jam dalam ${recent.length} catatan terakhir. Orang dewasa umumnya dianjurkan tidur 7–9 jam; coba tidur lebih awal malam ini.`,
    })
  }

  const trainedDays = new Set(sessions.filter(s => {
    const d = daysBetween(s.performed_on, today)
    return d >= 0 && d < 7
  }).map(s => s.performed_on)).size
  const restDays = recovery.filter(r => r.is_rest_day && daysBetween(r.log_date, today) >= 0 && daysBetween(r.log_date, today) < 7).length
  if (trainedDays >= 5 && restDays === 0) out.push({
    id: 'rest-day', tone: 'warn',
    text: `Kamu berlatih ${trainedDays} hari dalam 7 hari terakhir tanpa hari istirahat tercatat. Jadwalkan hari istirahat agar tubuh pulih.`,
  })

  const latest = [...recovery].sort((a, b) => b.log_date.localeCompare(a.log_date))[0]
  if (latest && latest.fatigue != null && latest.energy != null && latest.fatigue >= 4 && latest.energy <= 2 && daysBetween(latest.log_date, today) <= 1) {
    out.push({
      id: 'low-energy', tone: 'warn',
      text: 'Energi rendah dan kelelahan tinggi. Pertimbangkan sesi ringan atau istirahat. Bila berlanjut atau mengkhawatirkan, bicarakan dengan tenaga kesehatan.',
    })
  }
  return out
}

/** Skor status pemulihan 0–100 dari catatan terbaru; null bila tidak ada data cukup. */
export function recoveryStatus(log: RecoveryLog | undefined): { label: string; tone: 'good' | 'ok' | 'low' } | null {
  if (!log) return null
  const parts: number[] = []
  if (log.sleep_quality != null) parts.push((log.sleep_quality - 1) / 4)
  if (log.energy != null) parts.push((log.energy - 1) / 4)
  if (log.fatigue != null) parts.push(1 - (log.fatigue - 1) / 4)
  if (!parts.length) return null
  const s = (avg(parts) as number)
  if (s >= 0.66) return { label: 'Siap berlatih', tone: 'good' }
  if (s >= 0.4) return { label: 'Cukup pulih', tone: 'ok' }
  return { label: 'Butuh pemulihan', tone: 'low' }
}

// ─── Nutrisi ───────────────────────────────────────────────────────────────
export interface NutritionDay { date: string; meals: number; entries: number; protein: number; variety: number }

/** Konsistensi: berapa dari 4 jenis waktu makan tercatat per hari. Bukan target kalori. */
export function nutritionByDay(logs: NutritionLog[]): Map<string, NutritionDay> {
  const m = new Map<string, NutritionDay & { _m: Set<string>; _f: Set<string> }>()
  for (const l of logs) {
    const d = m.get(l.logged_on) ?? { date: l.logged_on, meals: 0, entries: 0, protein: 0, variety: 0, _m: new Set(), _f: new Set() }
    d._m.add(l.meal)
    d._f.add(l.food_name.trim().toLowerCase())
    d.entries++
    d.protein += l.protein_g ?? 0
    d.meals = d._m.size
    d.variety = d._f.size
    m.set(l.logged_on, d)
  }
  return m
}

// ─── Kebiasaan ─────────────────────────────────────────────────────────────
export function habitDayRate(habits: HabitDefinition[], logs: HabitLog[], date: string): number | null {
  const active = habits.filter(h => !h.is_archived)
  if (!active.length) return null
  const counts = new Map(logs.filter(l => l.log_date === date).map(l => [l.habit_id, l.completed_count]))
  const done = active.filter(h => (counts.get(h.id) ?? 0) >= h.target_per_day).length
  return done / active.length
}

/** Streak hari berturut-turut (berakhir hari ini atau kemarin) di mana habit tercapai. */
export function habitStreak(habit: HabitDefinition, logs: HabitLog[], today: string): number {
  const ok = new Set(logs.filter(l => l.habit_id === habit.id && l.completed_count >= habit.target_per_day).map(l => l.log_date))
  let d = ok.has(today) ? today : addDays(today, -1)
  let n = 0
  while (ok.has(d)) { n++; d = addDays(d, -1) }
  return n
}

export { isoWeekday }
