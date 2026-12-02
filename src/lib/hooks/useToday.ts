import { useAuth } from '@/lib/auth/AuthContext'
import { todayISO } from '@/lib/date'

/** Tanggal hari ini menurut zona waktu di profil pengguna. */
export function useToday(): string {
  const { profile } = useAuth()
  return todayISO(profile?.timezone)
}

/** ID pengguna yang sedang login (RequireAuth menjamin ada). */
export function useUid(): string {
  const { user } = useAuth()
  if (!user) throw new Error('Sesi tidak ditemukan.')
  return user.id
}
