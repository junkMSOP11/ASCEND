/** Tipe data yang dipakai lintas modul. Mengikuti skema di supabase/migrations. */
export interface Profile {
  id: string
  display_name: string
  timezone: string
  weekly_training_goal: number
  created_at: string
  updated_at: string
}

export type ExerciseCategory = 'push' | 'pull' | 'legs' | 'core' | 'mobility' | 'conditioning'
export type ExerciseMeasure = 'reps' | 'duration'

export interface Exercise {
  id: string
  user_id: string | null
  name: string
  category: ExerciseCategory
  measure: ExerciseMeasure
  uses_load: boolean
  description: string | null
  is_archived: boolean
}

export interface WorkoutPlan {
  id: string
  user_id: string
  name: string
  notes: string | null
  weekdays: number[] // 1 = Senin … 7 = Minggu
  created_at: string
}

export interface PlanExercise {
  id: string
  user_id: string
  plan_id: string
  exercise_id: string
  position: number
  target_sets: number | null
  target_reps: number | null
  target_duration_seconds: number | null
}

export interface WorkoutSession {
  id: string
  user_id: string
  plan_id: string | null
  performed_on: string
  duration_minutes: number | null
  notes: string | null
  created_at: string
}

export interface WorkoutSet {
  id: string
  user_id: string
  session_id: string
  exercise_id: string
  set_number: number
  reps: number | null
  duration_seconds: number | null
  load_kg: number | null
  difficulty: number | null
  notes: string | null
}

export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack'

export interface NutritionLog {
  id: string
  user_id: string
  logged_on: string
  meal: MealType
  food_name: string
  portion: string | null
  protein_g: number | null
  estimated_kcal: number | null
  notes: string | null
  created_at: string
}

export interface RecoveryLog {
  id: string
  user_id: string
  log_date: string
  sleep_start: string | null
  sleep_end: string | null
  sleep_minutes: number | null
  sleep_quality: number | null
  energy: number | null
  fatigue: number | null
  is_rest_day: boolean
  body_notes: string | null
  body_weight_kg: number | null
  created_at: string
}

export type HabitCategory = 'hydration' | 'nutrition' | 'training' | 'sleep' | 'mobility' | 'recovery' | 'other'

export interface HabitDefinition {
  id: string
  user_id: string
  name: string
  category: HabitCategory
  target_per_day: number
  is_default: boolean
  is_archived: boolean
}

export interface HabitLog {
  id: string
  user_id: string
  habit_id: string
  log_date: string
  completed_count: number
}

export type RecCategory = 'training' | 'nutrition' | 'recovery' | 'habit' | 'general_wellness'
export type RecStatus = 'pending' | 'active' | 'completed' | 'rejected'

export interface AiRecommendation {
  id: string
  user_id: string
  title: string
  category: RecCategory
  body: string
  rationale: string | null
  source: string
  status: RecStatus
  start_date: string | null
  user_note: string | null
  import_hash: string | null
  created_at: string
}
