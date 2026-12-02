import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import type { SupabaseClient } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase'
import type { Profile } from '@/types/domain'

export interface ProfilePatch {
  display_name?: string
  timezone?: string
  weekly_training_goal?: number
}

interface AuthValue {
  user: User | null
  profile: Profile | null
  /** true bila profil gagal dimuat atau tidak ditemukan di database. */
  profileError: boolean
  loading: boolean
  signIn: (email: string, password: string) => Promise<void>
  signUp: (input: { email: string; password: string; displayName: string }) => Promise<{ needsConfirmation: boolean }>
  signOut: () => Promise<void>
  refreshProfile: () => Promise<void>
  updateProfile: (patch: ProfilePatch) => Promise<void>
  deleteAccount: () => Promise<void>
}

const AuthContext = createContext<AuthValue | null>(null)

const GENERIC_ERROR = 'Terjadi kesalahan. Coba lagi.'

/** Menerjemahkan pesan Supabase Auth ke Bahasa Indonesia yang bisa dipahami pengguna. */
export function translateAuthError(message: string): string {
  const m = message.toLowerCase()
  if (m.includes('invalid login credentials')) return 'Email atau kata sandi salah.'
  if (m.includes('email not confirmed')) return 'Email belum dikonfirmasi. Cek kotak masuk kamu.'
  if (m.includes('already registered') || m.includes('already been registered')) return 'Email sudah terdaftar. Coba masuk.'
  if (m.includes('password')) return 'Kata sandi minimal 8 dan maksimal 72 karakter.'
  if (m.includes('rate limit') || m.includes('too many')) return 'Terlalu banyak percobaan. Tunggu beberapa menit.'
  if (m.includes('failed to fetch') || m.includes('network')) return 'Tidak bisa terhubung ke server. Periksa koneksi internet.'
  return GENERIC_ERROR
}

function client(): SupabaseClient {
  if (!supabase) throw new Error('Supabase belum dikonfigurasi. Lihat remidi.md.')
  return supabase
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [profileError, setProfileError] = useState(false)
  const [loading, setLoading] = useState<boolean>(supabase !== null)

  const fetchProfile = useCallback(async (userId: string) => {
    if (!supabase) return
    const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle()
    if (error) {
      console.error('Gagal memuat profil:', error)
      setProfile(null)
      setProfileError(true)
      return
    }
    setProfile((data as Profile | null) ?? null)
    setProfileError(data === null)
  }, [])

  useEffect(() => {
    const c = supabase
    if (!c) return
    let active = true

    c.auth
      .getSession()
      .then(async ({ data }) => {
        if (!active) return
        setSession(data.session)
        if (data.session) await fetchProfile(data.session.user.id)
      })
      .catch(err => console.error('Gagal membaca sesi:', err))
      .finally(() => { if (active) setLoading(false) })

    const { data: listener } = c.auth.onAuthStateChange((_event, next) => {
      setSession(next)
      if (next) void fetchProfile(next.user.id)
      else { setProfile(null); setProfileError(false) }
    })

    return () => {
      active = false
      listener.subscription.unsubscribe()
    }
  }, [fetchProfile])

  const signIn = useCallback(async (email: string, password: string) => {
    const { error } = await client().auth.signInWithPassword({ email, password })
    if (error) throw new Error(translateAuthError(error.message))
  }, [])

  const signUp = useCallback(async ({ email, password, displayName }: { email: string; password: string; displayName: string }) => {
    const { data, error } = await client().auth.signUp({
      email,
      password,
      options: { data: { display_name: displayName } },
    })
    if (error) throw new Error(translateAuthError(error.message))
    // Bila "Confirm email" aktif, session baru terbentuk setelah email dikonfirmasi.
    return { needsConfirmation: data.session === null }
  }, [])

  const signOut = useCallback(async () => {
    await supabase?.auth.signOut()
    setProfile(null)
    setProfileError(false)
  }, [])

  const refreshProfile = useCallback(async () => {
    const uid = session?.user.id
    if (uid) await fetchProfile(uid)
  }, [session, fetchProfile])

  const updateProfile = useCallback(async (patch: ProfilePatch) => {
    const uid = session?.user.id
    if (!uid) throw new Error('Sesi tidak ditemukan. Masuk ulang.')
    const { data, error } = await client().from('profiles').update(patch).eq('id', uid).select('*').single()
    if (error) {
      console.error('Gagal menyimpan profil:', error)
      throw new Error('Profil gagal disimpan. Coba lagi.')
    }
    setProfile(data as Profile)
    setProfileError(false)
  }, [session])

  /** Menghapus akun lewat fungsi SQL `delete_my_account` (SECURITY DEFINER). Service key tidak dipakai. */
  const deleteAccount = useCallback(async () => {
    const c = client()
    const { error } = await c.rpc('delete_my_account')
    if (error) {
      console.error('Gagal menghapus akun:', error)
      throw new Error('Akun gagal dihapus. Coba lagi.')
    }
    await c.auth.signOut().catch(() => undefined)
    setProfile(null)
    setProfileError(false)
  }, [])

  const value = useMemo<AuthValue>(() => ({
    user: session?.user ?? null,
    profile,
    profileError,
    loading,
    signIn,
    signUp,
    signOut,
    refreshProfile,
    updateProfile,
    deleteAccount,
  }), [session, profile, profileError, loading, signIn, signUp, signOut, refreshProfile, updateProfile, deleteAccount])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth harus dipakai di dalam AuthProvider')
  return ctx
}
