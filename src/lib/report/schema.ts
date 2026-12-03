/** Skema laporan ASCEND (ekspor/impor). Validasi mengikuti constraint di database. */
import { z } from 'zod'

export const SCHEMA_VERSION = 1

const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal harus YYYY-MM-DD').refine(s => {
  const d = new Date(s + 'T12:00:00Z')
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s
}, 'Tanggal tidak valid')
const isoTs = z.string().refine(s => !Number.isNaN(Date.parse(s)), 'Waktu tidak valid')
const optText = (max: number) => z.string().max(max).nullish().transform(v => (v && v.trim() ? v.trim() : null))
const optInt = (min: number, max: number) => z.number().int().min(min).max(max).nullish().transform(v => v ?? null)
const optNum = (min: number, max: number) => z.number().min(min).max(max).nullish().transform(v => v ?? null)

export const categoryEnum = z.enum(['push', 'pull', 'legs', 'core', 'mobility', 'conditioning'])
export const mealEnum = z.enum(['breakfast', 'lunch', 'dinner', 'snack'])
export const habitCategoryEnum = z.enum(['hydration', 'nutrition', 'training', 'sleep', 'mobility', 'recovery', 'other'])
export const recCategoryEnum = z.enum(['training', 'nutrition', 'recovery', 'habit', 'general_wellness'])
export const recStatusEnum = z.enum(['pending', 'active', 'completed', 'rejected'])

export const setSchema = z.object({
  exercise: z.string().trim().min(1).max(80),
  set_number: z.number().int().min(1).max(100),
  reps: optInt(0, 1000),
  duration_seconds: optInt(0, 7200),
  load_kg: optNum(0, 1000),
  difficulty: optInt(1, 10),
  notes: optText(300),
}).refine(s => s.reps != null || s.duration_seconds != null, 'Set harus punya reps atau duration_seconds')

export const trainingSchema = z.object({
  date: dateStr,
  plan: optText(80),
  duration_minutes: optInt(1, 600),
  notes: optText(1000),
  sets: z.array(setSchema).max(500).default([]),
})

export const nutritionSchema = z.object({
  date: dateStr, meal: mealEnum,
  food: z.string().trim().min(1).max(120),
  portion: optText(80), protein_g: optNum(0, 500), estimated_kcal: optInt(0, 10000), notes: optText(500),
})

export const recoverySchema = z.object({
  date: dateStr,
  sleep_start: isoTs.nullish().transform(v => v ?? null),
  sleep_end: isoTs.nullish().transform(v => v ?? null),
  sleep_minutes: optInt(0, 1440),
  sleep_quality: optInt(1, 5), energy: optInt(1, 5), fatigue: optInt(1, 5),
  is_rest_day: z.boolean().default(false),
  body_notes: optText(1000), body_weight_kg: optNum(20, 400),
}).refine(r => !r.sleep_start || !r.sleep_end || Date.parse(r.sleep_end) > Date.parse(r.sleep_start), 'sleep_end harus setelah sleep_start')

export const habitLogSchema = z.object({
  date: dateStr,
  habit: z.string().trim().min(1).max(60),
  completed_count: z.number().int().min(0).max(20),
  target_per_day: optInt(1, 20),
  category: habitCategoryEnum.nullish().transform(v => v ?? null),
})

export const recSchema = z.object({
  title: z.string().trim().min(1).max(160),
  category: recCategoryEnum,
  body: z.string().trim().min(1).max(8000),
  rationale: optText(2000),
  source: z.string().trim().min(1).max(80).nullish().transform(v => v ?? 'import'),
  status: recStatusEnum.default('pending'),
  start_date: dateStr.nullish().transform(v => v ?? null),
  user_note: optText(1000),
  created_at: isoTs.nullish().transform(v => v ?? null),
})

export const customExerciseSchema = z.object({
  name: z.string().trim().min(1).max(80), category: categoryEnum,
  measure: z.enum(['reps', 'duration']).default('reps'), uses_load: z.boolean().default(false), description: optText(500),
})

export const planSchema = z.object({
  name: z.string().trim().min(1).max(80), notes: optText(500),
  weekdays: z.array(z.number().int().min(1).max(7)).max(7).default([]),
  exercises: z.array(z.object({
    exercise: z.string().trim().min(1).max(80),
    target_sets: optInt(1, 20), target_reps: optInt(1, 500), target_duration_seconds: optInt(1, 7200),
  })).max(100).default([]),
})

export const habitDefSchema = z.object({
  name: z.string().trim().min(1).max(60), category: habitCategoryEnum.default('other'), target_per_day: z.number().int().min(1).max(20).default(1),
})

export const SECTIONS = ['training_history', 'nutrition_history', 'recovery_history', 'habit_history', 'recommendations', 'custom_exercises', 'workout_plans', 'habit_definitions'] as const
export type SectionKey = typeof SECTIONS[number]

export const SECTION_SCHEMAS = {
  training_history: trainingSchema, nutrition_history: nutritionSchema, recovery_history: recoverySchema,
  habit_history: habitLogSchema, recommendations: recSchema, custom_exercises: customExerciseSchema,
  workout_plans: planSchema, habit_definitions: habitDefSchema,
} as const

export const SECTION_LABEL: Record<SectionKey, string> = {
  training_history: 'Riwayat latihan', nutrition_history: 'Riwayat nutrisi', recovery_history: 'Riwayat pemulihan',
  habit_history: 'Riwayat kebiasaan', recommendations: 'Rekomendasi', custom_exercises: 'Exercise buatan sendiri',
  workout_plans: 'Workout plan', habit_definitions: 'Definisi kebiasaan',
}

export type TrainingItem = z.output<typeof trainingSchema>
export type NutritionItem = z.output<typeof nutritionSchema>
export type RecoveryItem = z.output<typeof recoverySchema>
export type HabitLogItem = z.output<typeof habitLogSchema>
export type RecItem = z.output<typeof recSchema>
export type CustomExerciseItem = z.output<typeof customExerciseSchema>
export type PlanItem = z.output<typeof planSchema>
export type HabitDefItem = z.output<typeof habitDefSchema>

export interface ReportSummary {
  period: { from: string | null; to: string | null }
  counts: Record<string, number>
  notes: string[]
}

export interface Report {
  app: 'ASCEND'
  schema_version: number
  generated_at: string
  about: string
  profile: { display_name: string; timezone: string; weekly_training_goal: number }
  training_history: TrainingItem[]
  nutrition_history: NutritionItem[]
  recovery_history: RecoveryItem[]
  habit_history: HabitLogItem[]
  recommendations: RecItem[]
  custom_exercises: CustomExerciseItem[]
  workout_plans: PlanItem[]
  habit_definitions: HabitDefItem[]
  summary: ReportSummary
}
