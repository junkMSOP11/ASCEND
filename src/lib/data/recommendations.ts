import { db, fetchAll, unwrap } from '@/lib/db'
import type { AiRecommendation, RecCategory, RecStatus } from '@/types/domain'

export interface RecInput {
  title: string
  category: RecCategory
  body: string
  rationale: string | null
  source: string
  status: RecStatus
  start_date: string | null
  user_note: string | null
  import_hash: string | null
}

export const REC_CATEGORIES: { value: RecCategory; label: string }[] = [
  { value: 'training', label: 'Training' }, { value: 'nutrition', label: 'Nutrition' },
  { value: 'recovery', label: 'Recovery' }, { value: 'habit', label: 'Habit' },
  { value: 'general_wellness', label: 'General Wellness' },
]
export const REC_STATUSES: { value: RecStatus; label: string }[] = [
  { value: 'pending', label: 'Pending' }, { value: 'active', label: 'Active' },
  { value: 'completed', label: 'Completed' }, { value: 'rejected', label: 'Rejected' },
]

export function listRecommendations(): Promise<AiRecommendation[]> {
  return fetchAll<AiRecommendation>(
    (a, b) => db().from('ai_recommendations').select('*').order('created_at', { ascending: false }).range(a, b),
    'Rekomendasi gagal dimuat.',
  )
}
export async function createRecommendations(userId: string, items: RecInput[]): Promise<void> {
  if (!items.length) return
  unwrap(await db().from('ai_recommendations').insert(items.map(i => ({ ...i, user_id: userId }))).select('id'), 'Rekomendasi gagal disimpan.')
}
export async function updateRecommendation(id: string, patch: Partial<RecInput>): Promise<void> {
  unwrap(await db().from('ai_recommendations').update(patch).eq('id', id).select('id'), 'Rekomendasi gagal diperbarui.')
}
export async function deleteRecommendation(id: string): Promise<void> {
  unwrap(await db().from('ai_recommendations').delete().eq('id', id).select('id'), 'Rekomendasi gagal dihapus.')
}
