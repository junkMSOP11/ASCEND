import { useState, type ChangeEvent, type FormEvent, type ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { LogIn, UserPlus } from 'lucide-react'
import clsx from 'clsx'
import { Logo } from '@/components/layout/Logo'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Field } from '@/components/ui/Field'
import { Skeleton } from '@/components/ui/Skeleton'
import { useToast } from '@/components/ui/Toast'
import { SetupNotice } from '@/components/auth/SetupNotice'
import { useAuth } from '@/lib/auth/AuthContext'
import { supabaseConfigError } from '@/lib/supabase'

type Mode = 'signin' | 'signup'
interface Values { email: string; password: string; displayName: string }
type Errors = Partial<Record<keyof Values, string>>

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function validate(mode: Mode, v: Values): Errors {
  const errors: Errors = {}
  if (!EMAIL_RE.test(v.email)) errors.email = 'Masukkan alamat email yang valid.'
  if (mode === 'signin') {
    if (!v.password) errors.password = 'Kata sandi wajib diisi.'
  } else {
    if (v.password.length < 8) errors.password = 'Kata sandi minimal 8 karakter.'
    else if (v.password.length > 72) errors.password = 'Kata sandi maksimal 72 karakter.'
    if (v.displayName.length < 2 || v.displayName.length > 40) errors.displayName = 'Nama panggilan 2–40 karakter.'
  }
  return errors
}

function AuthFrame({ children }: { children: ReactNode }) {
  return (
    <main className="grid min-h-screen place-items-center px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-8 flex justify-center"><Logo /></div>
        {children}
      </div>
    </main>
  )
}

export default function Login() {
  const { user, loading, signIn, signUp } = useAuth()
  const toast = useToast()
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from ?? '/'

  const [mode, setMode] = useState<Mode>('signin')
  const [values, setValues] = useState<Values>({ email: '', password: '', displayName: '' })
  const [errors, setErrors] = useState<Errors>({})
  const [submitting, setSubmitting] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)

  if (supabaseConfigError) return <AuthFrame><SetupNotice message={supabaseConfigError} /></AuthFrame>
  if (loading) return <AuthFrame><Skeleton className="h-96" /></AuthFrame>
  if (user) return <Navigate to={from} replace />

  const field = (key: keyof Values) => (e: ChangeEvent<HTMLInputElement>) =>
    setValues(v => ({ ...v, [key]: e.target.value }))

  function switchMode(next: Mode) {
    setMode(next)
    setErrors({})
    setNotice(null)
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const v: Values = { email: values.email.trim(), password: values.password, displayName: values.displayName.trim() }
    const found = validate(mode, v)
    setErrors(found)
    if (Object.keys(found).length > 0) return

    setSubmitting(true)
    setNotice(null)
    try {
      if (mode === 'signin') {
        await signIn(v.email, v.password)
        toast.success('Selamat datang kembali.')
      } else {
        const { needsConfirmation } = await signUp({ email: v.email, password: v.password, displayName: v.displayName })
        if (needsConfirmation) setNotice('Akun dibuat. Cek email untuk konfirmasi, lalu masuk di sini.')
        else toast.success('Akun dibuat. Selamat datang di ASCEND.')
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Terjadi kesalahan. Coba lagi.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthFrame>
      <Card className="animate-fade-up p-6 md:p-8">
        <div role="group" aria-label="Pilih mode" className="mb-6 grid grid-cols-2 gap-1 rounded-xl border border-line bg-raised p-1">
          {(['signin', 'signup'] as const).map(m => (
            <button key={m} type="button" aria-pressed={mode === m} onClick={() => switchMode(m)}
              className={clsx('min-h-[40px] rounded-lg text-sm font-semibold transition-colors',
                mode === m ? 'bg-emerald-500 text-ink' : 'text-muted hover:text-fg')}>
              {m === 'signin' ? 'Masuk' : 'Daftar'}
            </button>
          ))}
        </div>

        <form onSubmit={onSubmit} noValidate className="space-y-4">
          {mode === 'signup' && (
            <Field label="Nama panggilan" name="displayName" autoComplete="nickname" placeholder="Contoh: Rafi"
              maxLength={40} value={values.displayName} onChange={field('displayName')} error={errors.displayName} />
          )}
          <Field label="Email" type="email" name="email" autoComplete="email" inputMode="email" placeholder="kamu@email.com"
            value={values.email} onChange={field('email')} error={errors.email} />
          <Field label="Kata sandi" type="password" name="password"
            autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
            placeholder={mode === 'signup' ? 'Minimal 8 karakter' : '••••••••'}
            value={values.password} onChange={field('password')} error={errors.password}
            hint={mode === 'signup' ? 'Gunakan kata sandi yang sulit ditebak.' : undefined} />

          {notice && (
            <p role="status" className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">
              {notice}
            </p>
          )}

          <Button type="submit" loading={submitting} className="w-full">
            {mode === 'signin' ? <LogIn size={16} aria-hidden /> : <UserPlus size={16} aria-hidden />}
            {mode === 'signin' ? 'Masuk' : 'Buat akun'}
          </Button>
        </form>

        <p className="mt-6 text-center text-xs text-muted">
          Data latihan, nutrisi, dan pemulihanmu bersifat privat — hanya kamu yang bisa melihatnya.
        </p>
      </Card>
    </AuthFrame>
  )
}
