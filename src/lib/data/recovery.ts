import { db, fetchAll, unwrap } from '@/lib/db'
import type { RecoveryLog } from '@/types/domain'

export interface RecoveryInput {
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
}

export function listRecovery(from?: string, to?: string): Promise<RecoveryLog[]> {
  return fetchAll<RecoveryLog>((a, b) => {
    let q = db().from('recovery_logs').select('*')
    if (from) q = q.gte('log_date', from)
    if (to) q = q.lte('log_date', to)
    return q.order('log_date', { ascending: false }).range(a, b)
  }, 'Catatan pemulihan gagal dimuat.')
}

/** Satu catatan per hari (unique user_id + log_date): simpan = buat atau perbarui. */
export async function saveRecovery(userId: string, input: RecoveryInput): Promise<void> {
  unwrap(await db().from('recovery_logs').upsert({ ...input, user_id: userId }, { onConflict: 'user_id,log_date' }).select('id'),
    'Catatan pemulihan gagal disimpan.')
}
export async function deleteRecovery(id: string): Promise<void> {
  unwrap(await db().from('recovery_logs').delete().eq('id', id).select('id'), 'Catatan pemulihan gagal dihapus.')
}
