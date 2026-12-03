import { db, unwrap } from '@/lib/db'
import { listExercises } from '@/lib/data/exercises'
import { listHabitLogs, listHabits } from '@/lib/data/habits'
import { listNutrition } from '@/lib/data/nutrition'
import { listPlans } from '@/lib/data/plans'
import { listRecommendations } from '@/lib/data/recommendations'
import { listRecovery } from '@/lib/data/recovery'
import { listSessionsWithSets } from '@/lib/data/sessions'
import { SCHEMA_VERSION, type Report } from '@/lib/report/schema'
import type {
  AiRecommendation, Exercise, HabitDefinition, HabitLog, NutritionLog, PlanExercise, Profile, RecoveryLog, WorkoutPlan,
} from '@/types/domain'
import type { SessionWithSets } from '@/lib/data/sessions'

export interface UserData {
  profile: Pick<Profile, 'display_name' | 'timezone' | 'weekly_training_goal'>
  exercises: Exercise[]
  plans: WorkoutPlan[]
  planItems: PlanExercise[]
  sessions: SessionWithSets[]
  nutrition: NutritionLog[]
  recovery: RecoveryLog[]
  habits: HabitDefinition[]
  habitLogs: HabitLog[]
  recs: AiRecommendation[]
}

/** Memuat seluruh data milik pengguna yang sedang login (RLS membatasi ke baris sendiri). */
export async function loadUserData(userId: string): Promise<UserData> {
  const [prof, exercises, p, sessions, nutrition, recovery, habits, habitLogs, recs] = await Promise.all([
    db().from('profiles').select('display_name,timezone,weekly_training_goal').eq('id', userId).maybeSingle(),
    listExercises(), listPlans(), listSessionsWithSets(), listNutrition(), listRecovery(), listHabits(), listHabitLogs(), listRecommendations(),
  ])
  const profile = (unwrap(prof, 'Profil gagal dimuat.') as UserData['profile'] | null) ?? { display_name: 'Atlet', timezone: 'Asia/Jakarta', weekly_training_goal: 3 }
  return { profile, exercises, plans: p.plans, planItems: p.items, sessions, nutrition, recovery, habits, habitLogs, recs }
}

export interface BuildOptions { since?: string | null; now?: Date }

const ABOUT = 'Laporan data kebugaran pribadi dari ASCEND. Semua nilai berasal dari catatan pengguna. Satuan: load_kg = kilogram, duration_seconds = detik, '
  + 'sleep_minutes = menit, difficulty (RPE) 1–10, sleep_quality/energy/fatigue 1–5 (fatigue 5 = sangat lelah), protein_g = gram. '
  + 'Field bernilai null berarti tidak dicatat — jangan diasumsikan. Tidak ada target kalori; estimated_kcal hanyalah estimasi opsional dari pengguna.'

/** Membangun laporan lengkap. `since` (YYYY-MM-DD) membatasi riwayat bertanggal; definisi/plan/exercise selalu disertakan. */
export function buildReport(d: UserData, opt: BuildOptions = {}): Report {
  const since = opt.since ?? null
  const keep = (date: string) => !since || date >= since
  const exName = new Map(d.exercises.map(e => [e.id, e.name]))
  const planName = new Map(d.plans.map(p => [p.id, p.name]))
  const habitById = new Map(d.habits.map(h => [h.id, h]))

  const training_history = d.sessions.filter(s => keep(s.performed_on)).map(s => ({
    date: s.performed_on, plan: s.plan_id ? planName.get(s.plan_id) ?? null : null,
    duration_minutes: s.duration_minutes, notes: s.notes,
    sets: s.sets.map(x => ({
      exercise: exName.get(x.exercise_id) ?? 'Exercise', set_number: x.set_number, reps: x.reps,
      duration_seconds: x.duration_seconds, load_kg: x.load_kg != null ? Number(x.load_kg) : null, difficulty: x.difficulty, notes: x.notes,
    })),
  })).sort((a, b) => a.date.localeCompare(b.date))

  const nutrition_history = d.nutrition.filter(n => keep(n.logged_on)).map(n => ({
    date: n.logged_on, meal: n.meal, food: n.food_name, portion: n.portion,
    protein_g: n.protein_g != null ? Number(n.protein_g) : null, estimated_kcal: n.estimated_kcal, notes: n.notes,
  })).sort((a, b) => a.date.localeCompare(b.date))

  const recovery_history = d.recovery.filter(r => keep(r.log_date)).map(r => ({
    date: r.log_date, sleep_start: r.sleep_start, sleep_end: r.sleep_end, sleep_minutes: r.sleep_minutes,
    sleep_quality: r.sleep_quality, energy: r.energy, fatigue: r.fatigue, is_rest_day: r.is_rest_day,
    body_notes: r.body_notes, body_weight_kg: r.body_weight_kg != null ? Number(r.body_weight_kg) : null,
  })).sort((a, b) => a.date.localeCompare(b.date))

  const habit_history = d.habitLogs.filter(l => keep(l.log_date) && habitById.has(l.habit_id)).map(l => {
    const h = habitById.get(l.habit_id)!
    return { date: l.log_date, habit: h.name, completed_count: l.completed_count, target_per_day: h.target_per_day, category: h.category }
  }).sort((a, b) => a.date.localeCompare(b.date) || a.habit.localeCompare(b.habit))

  const recommendations = d.recs.filter(r => keep(r.created_at.slice(0, 10))).map(r => ({
    title: r.title, category: r.category, body: r.body, rationale: r.rationale, source: r.source, status: r.status,
    start_date: r.start_date, user_note: r.user_note, created_at: r.created_at,
  }))

  const custom_exercises = d.exercises.filter(e => e.user_id).map(e => ({
    name: e.name, category: e.category, measure: e.measure, uses_load: e.uses_load, description: e.description,
  }))
  const workout_plans = d.plans.map(p => ({
    name: p.name, notes: p.notes, weekdays: p.weekdays,
    exercises: d.planItems.filter(i => i.plan_id === p.id).sort((a, b) => a.position - b.position).map(i => ({
      exercise: exName.get(i.exercise_id) ?? 'Exercise', target_sets: i.target_sets, target_reps: i.target_reps, target_duration_seconds: i.target_duration_seconds,
    })),
  }))
  const habit_definitions = d.habits.filter(h => !h.is_archived).map(h => ({ name: h.name, category: h.category, target_per_day: h.target_per_day }))

  const dates = [...training_history.map(x => x.date), ...nutrition_history.map(x => x.date), ...recovery_history.map(x => x.date), ...habit_history.map(x => x.date)].sort()
  const now = opt.now ?? new Date()
  return {
    app: 'ASCEND', schema_version: SCHEMA_VERSION, generated_at: now.toISOString(), about: ABOUT,
    profile: { display_name: d.profile.display_name, timezone: d.profile.timezone, weekly_training_goal: d.profile.weekly_training_goal },
    training_history, nutrition_history, recovery_history, habit_history, recommendations, custom_exercises, workout_plans, habit_definitions,
    summary: {
      period: { from: since ?? dates[0] ?? null, to: dates[dates.length - 1] ?? null },
      counts: {
        training_sessions: training_history.length, training_sets: training_history.reduce((a, s) => a + s.sets.length, 0),
        nutrition_entries: nutrition_history.length, recovery_days: recovery_history.length,
        habit_entries: habit_history.length, recommendations: recommendations.length,
      },
      notes: dates.length === 0 ? ['Belum ada data bertanggal pada periode ini. Jangan membuat kesimpulan tanpa data.'] : [],
    },
  }
}

