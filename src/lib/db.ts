import type { PostgrestError, SupabaseClient } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase'

/** Client Supabase; melempar error jelas bila konfigurasi belum lengkap. */
export function db(): SupabaseClient {
  if (!supabase) throw new Error('Supabase belum dikonfigurasi. Lihat README.md.')
  return supabase
}

/** Error yang aman ditampilkan ke pengguna. Detail teknis dicatat di console. */
export class DbError extends Error {
  code?: string
  constructor(message: string, code?: string) {
    super(message)
    this.name = 'DbError'
    this.code = code
  }
}

export function unwrap<T>(res: { data: T | null; error: PostgrestError | null }, userMessage: string): T {
  if (res.error) {
    console.error(userMessage, res.error)
    if (res.error.code === '23503') throw new DbError('Data ini masih dipakai di data lain, jadi tidak bisa dihapus.', '23503')
    if (res.error.code === '23505') throw new DbError('Data dengan nama/tanggal yang sama sudah ada.', '23505')
    throw new DbError(userMessage, res.error.code)
  }
  return res.data as T
}

/** Membaca semua baris dengan paginasi (batas default PostgREST 1000 baris). */
export async function fetchAll<T>(
  page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: PostgrestError | null }>,
  userMessage: string,
  pageSize = 1000,
): Promise<T[]> {
  const out: T[] = []
  for (let from = 0; ; from += pageSize) {
    const rows = unwrap(await page(from, from + pageSize - 1), userMessage)
    out.push(...rows)
    if (rows.length < pageSize) break
  }
  return out
}

export function chunk<T>(arr: T[], size: number): T[][] {
  const out: T[][] = []
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size))
  return out
}

export function errMsg(e: unknown, fallback = 'Terjadi kesalahan. Coba lagi.'): string {
  return e instanceof Error && e.message ? e.message : fallback
}
