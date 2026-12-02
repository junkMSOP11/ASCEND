import { db, fetchAll, unwrap } from '@/lib/db'
import type { HabitCategory, HabitDefinition, HabitLog } from '@/types/domain'

export interface HabitInput { name: string; category: HabitCategory; target_per_day: number }

export const HABIT_CATEGORIES: { value: HabitCategory; label: string }[] = [
  { value: 'hydration', label: 'Hidrasi' }, { value: 'nutrition', label: 'Nutrisi' },
  { value: 'training', label: 'Latihan' }, { value: 'sleep', label: 'Tidur' },
  { value: 'mobility', label: 'Mobilitas' }, { value: 'recovery', label: 'Pemulihan' },
  { value: 'other', label: 'Lainnya' },
]

export async function listHabits(): Promise<HabitDefinition[]> {
  return unwrap(await db().from('habit_definitions').select('*').order('created_at', { ascending: true }), 'Kebiasaan gagal dimuat.') as HabitDefinition[]
}

export function listHabitLogs(from?: string, to?: string): Promise<HabitLog[]> {
  return fetchAll<HabitLog>((a, b) => {
    let q = db().from('habit_logs').select('*')
    if (from) q = q.gte('log_date', from)
    if (to) q = q.lte('log_date', to)
    return q.order('log_date', { ascending: false }).range(a, b)
  }, 'Catatan kebiasaan gagal dimuat.')
}

export async function createHabit(userId: string, input: HabitInput): Promise<void> {
  unwrap(await db().from('habit_definitions').insert({ ...input, name: input.name.trim(), user_id: userId }).select('id'), 'Kebiasaan gagal disimpan.')
}
export async function updateHabit(id: string, patch: Partial<HabitInput> & { is_archived?: boolean }): Promise<void> {
  unwrap(await db().from('habit_definitions').update(patch).eq('id', id).select('id'), 'Kebiasaan gagal diperbarui.')
}
export async function deleteHabit(id: string): Promise<void> {
  unwrap(await db().from('habit_definitions').delete().eq('id', id).select('id'), 'Kebiasaan gagal dihapus.')
}
export async function setHabitCount(userId: string, habitId: string, date: string, count: number): Promise<void> {
  unwrap(await db().from('habit_logs')
    .upsert({ user_id: userId, habit_id: habitId, log_date: date, completed_count: count }, { onConflict: 'habit_id,log_date' })
    .select('id'), 'Kebiasaan gagal dicatat.')
}
