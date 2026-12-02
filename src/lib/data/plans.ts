import { db, unwrap } from '@/lib/db'
import type { PlanExercise, WorkoutPlan } from '@/types/domain'

export interface PlanInput { name: string; notes?: string | null; weekdays: number[] }
export interface PlanExerciseInput {
  exercise_id: string
  target_sets: number | null
  target_reps: number | null
  target_duration_seconds: number | null
}

export async function listPlans(): Promise<{ plans: WorkoutPlan[]; items: PlanExercise[] }> {
  const c = db()
  const [p, i] = await Promise.all([
    c.from('workout_plans').select('*').order('created_at', { ascending: true }),
    c.from('plan_exercises').select('*').order('position', { ascending: true }),
  ])
  return {
    plans: unwrap(p, 'Workout plan gagal dimuat.') as WorkoutPlan[],
    items: unwrap(i, 'Isi plan gagal dimuat.') as PlanExercise[],
  }
}

export async function createPlan(userId: string, input: PlanInput): Promise<WorkoutPlan> {
  const res = await db().from('workout_plans')
    .insert({ user_id: userId, name: input.name.trim(), notes: input.notes?.trim() || null, weekdays: input.weekdays })
    .select('*').single()
  return unwrap(res, 'Plan gagal disimpan.') as WorkoutPlan
}

export async function updatePlan(id: string, input: PlanInput): Promise<void> {
  unwrap(await db().from('workout_plans')
    .update({ name: input.name.trim(), notes: input.notes?.trim() || null, weekdays: input.weekdays })
    .eq('id', id).select('id'), 'Plan gagal diperbarui.')
}

export async function deletePlan(id: string): Promise<void> {
  unwrap(await db().from('workout_plans').delete().eq('id', id).select('id'), 'Plan gagal dihapus.')
}

export async function addPlanExercise(userId: string, planId: string, position: number, input: PlanExerciseInput): Promise<PlanExercise> {
  const res = await db().from('plan_exercises')
    .insert({ user_id: userId, plan_id: planId, position, ...input }).select('*').single()
  return unwrap(res, 'Exercise gagal ditambahkan ke plan.') as PlanExercise
}

export async function removePlanExercise(id: string): Promise<void> {
  unwrap(await db().from('plan_exercises').delete().eq('id', id).select('id'), 'Exercise gagal dihapus dari plan.')
}
