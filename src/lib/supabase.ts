import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

/**
 * Membaca claim `role` dari JWT (tanpa verifikasi — hanya untuk mendeteksi salah pasang key).
 * Anon key berrole "anon", service_role harus TIDAK PERNAH sampai ke browser.
 */
function jwtRole(token: string): string | null {
  try {
    const payload = token.split('.')[1]
    if (!payload) return null
    const json = JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/')))
    return typeof json.role === 'string' ? json.role : null
  } catch {
    return null
  }
}

export function getSupabaseConfigError(): string | null {
  if (!url || !anonKey) return 'VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY belum diisi.'
  if (!/^https?:\/\//.test(url)) return 'VITE_SUPABASE_URL harus diawali https://'
  if (jwtRole(anonKey) === 'service_role' || anonKey.startsWith('sb_secret_')) {
    return 'Key yang terpasang adalah service_role/secret. Hanya anon (publishable) key yang boleh dipakai di frontend.'
  }
  return null
}

export const supabaseConfigError = getSupabaseConfigError()

/** `null` bila konfigurasi belum lengkap — UI menampilkan panduan setup, tidak crash. */
export const supabase: SupabaseClient | null = supabaseConfigError
  ? null
  : createClient(url as string, anonKey as string)
