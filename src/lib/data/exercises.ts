import { db, unwrap } from '@/lib/db'
import type { Exercise, ExerciseCategory, ExerciseMeasure } from '@/types/domain'

export interface ExerciseInput {
  name: string
  category: ExerciseCategory
  measure: ExerciseMeasure
  uses_load: boolean
  description?: string | null
}

export async function listExercises(): Promise<Exercise[]> {
  const res = await db().from('exercises').select('*').order('name', { ascending: true })
  return unwrap(res, 'Exercise gagal dimuat.') as Exercise[]
}

export async function createExercise(userId: string, input: ExerciseInput): Promise<Exercise> {
  const res = await db().from('exercises').insert({ ...input, name: input.name.trim(), user_id: userId }).select('*').single()
  return unwrap(res, 'Exercise gagal disimpan.') as Exercise
}

export async function setExerciseArchived(id: string, archived: boolean): Promise<void> {
  unwrap(await db().from('exercises').update({ is_archived: archived }).eq('id', id).select('id'), 'Exercise gagal diperbarui.')
}

/** Gagal dengan pesan ramah (kode 23503) bila exercise sudah dipakai di riwayat/plan. */
export async function deleteExercise(id: string): Promise<void> {
  unwrap(await db().from('exercises').delete().eq('id', id).select('id'), 'Exercise gagal dihapus.')
}
