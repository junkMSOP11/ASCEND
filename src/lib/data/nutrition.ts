import { db, fetchAll, unwrap } from '@/lib/db'
import type { MealType, NutritionLog } from '@/types/domain'

export interface NutritionInput {
  logged_on: string
  meal: MealType
  food_name: string
  portion: string | null
  protein_g: number | null
  estimated_kcal: number | null
  notes: string | null
}

export const MEALS: { value: MealType; label: string }[] = [
  { value: 'breakfast', label: 'Sarapan' },
  { value: 'lunch', label: 'Makan siang' },
  { value: 'dinner', label: 'Makan malam' },
  { value: 'snack', label: 'Camilan' },
]
export const mealLabel = (m: MealType) => MEALS.find(x => x.value === m)?.label ?? m

export function listNutrition(from?: string, to?: string): Promise<NutritionLog[]> {
  return fetchAll<NutritionLog>((a, b) => {
    let q = db().from('nutrition_logs').select('*')
    if (from) q = q.gte('logged_on', from)
    if (to) q = q.lte('logged_on', to)
    return q.order('logged_on', { ascending: false }).order('created_at', { ascending: true }).range(a, b)
  }, 'Catatan makan gagal dimuat.')
}

export async function createNutrition(userId: string, input: NutritionInput): Promise<void> {
  unwrap(await db().from('nutrition_logs').insert({ ...input, user_id: userId }).select('id'), 'Catatan makan gagal disimpan.')
}
export async function updateNutrition(id: string, input: NutritionInput): Promise<void> {
  unwrap(await db().from('nutrition_logs').update(input).eq('id', id).select('id'), 'Catatan makan gagal diperbarui.')
}
export async function deleteNutrition(id: string): Promise<void> {
  unwrap(await db().from('nutrition_logs').delete().eq('id', id).select('id'), 'Catatan makan gagal dihapus.')
}
