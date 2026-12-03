import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react'
import { AlertTriangle, LogOut, RefreshCw, Save, ShieldCheck, Trash2, User as UserIcon } from 'lucide-react'
import { Link } from 'react-router-dom'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { EmptyState } from '@/components/ui/EmptyState'
import { Field } from '@/components/ui/Field'
import { Skeleton } from '@/components/ui/Skeleton'
import { useToast } from '@/components/ui/Toast'
import { useAuth, type ProfilePatch } from '@/lib/auth/AuthContext'

const TIMEZONE_OPTIONS = [
  { value: 'Asia/Jakarta', label: 'WIB — Jakarta' },
  { value: 'Asia/Makassar', label: 'WITA — Makassar' },
  { value: 'Asia/Jayapura', label: 'WIT — Jayapura' },
  { value: 'Asia/Singapore', label: 'Singapura' },
  { value: 'UTC', label: 'UTC' },
]

const GOAL_OPTIONS = [1, 2, 3, 4, 5, 6, 7]
const CONFIRM_WORD = 'HAPUS'

interface FormState { displayName: string; timezone: string; goal: string }

export default function Settings() {
  const { user, profile, profileError, updateProfile, refreshProfile, signOut, deleteAccount } = useAuth()
  const toast = useToast()

  const [form, setForm] = useState<FormState>({ displayName: '', timezone: 'Asia/Jakarta', goal: '3' })
  const [nameError, setNameError] = useState<string | undefined>()
  const [saving, setSaving] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [confirmText, setConfirmText] = useState('')
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    if (!profile) return
    setForm({
      displayName: profile.display_name,
      timezone: profile.timezone,
      goal: String(profile.weekly_training_goal),
    })
  }, [profile])

  const setField = (key: keyof FormState) => (e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm(f => ({ ...f, [key]: e.target.value }))

  async function onSave(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const name = form.displayName.trim()
    if (name.length < 2 || name.length > 40) {
      setNameError('Nama panggilan 2–40 karakter.')
      return
    }
    setNameError(undefined)
    const patch: ProfilePatch = {
      display_name: name,
      timezone: form.timezone,
      weekly_training_goal: Number(form.goal),
    }
    setSaving(true)
    try {
      await updateProfile(patch)
      toast.success('Profil tersimpan.')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Profil gagal disimpan.')
    } finally {
      setSaving(false)
    }
  }

  async function handleSignOut() {
    try {
      await signOut()
      toast.info('Kamu telah keluar.')
    } catch {
      toast.error('Gagal keluar. Coba lagi.')
    }
  }

  function closeConfirm() {
    setConfirmOpen(false)
    setConfirmText('')
  }

  async function handleDelete() {
    setDeleting(true)
    try {
      await deleteAccount()
      closeConfirm()
      toast.info('Akun dan seluruh datamu telah dihapus.')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Akun gagal dihapus.')
    } finally {
      setDeleting(false)
    }
  }

  const canDelete = confirmText.trim().toUpperCase() === CONFIRM_WORD

  return (
    <>
      <PageHeader eyebrow="Akun & privasi" title="Settings" subtitle="Atur profil, pahami cara datamu dilindungi, dan kelola sesi." />

      <div className="grid max-w-3xl gap-4">
        <Card>
          <CardHeader icon={UserIcon} title="Profil" />
          {profile ? (
            <form onSubmit={onSave} noValidate className="grid gap-4 md:grid-cols-2">
              <div className="md:col-span-2">
                <Field label="Nama panggilan" maxLength={40} value={form.displayName} onChange={setField('displayName')}
                  error={nameError} hint="Dipakai untuk sapaan di Dashboard." />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="settings-tz" className="label block">Zona waktu</label>
                <select id="settings-tz" className="input" value={form.timezone} onChange={setField('timezone')}>
                  {TIMEZONE_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              </div>
              <div className="space-y-1.5">
                <label htmlFor="settings-goal" className="label block">Target latihan per minggu</label>
                <select id="settings-goal" className="input" value={form.goal} onChange={setField('goal')}>
                  {GOAL_OPTIONS.map(n => <option key={n} value={n}>{n} kali</option>)}
                </select>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 md:col-span-2">
                <p className="truncate text-xs text-muted">Masuk sebagai {user?.email}</p>
                <Button type="submit" loading={saving}><Save size={16} aria-hidden />Simpan profil</Button>
              </div>
            </form>
          ) : profileError ? (
            <EmptyState icon={AlertTriangle} title="Profil belum termuat"
              hint="Profil tidak ditemukan. Pastikan migrasi database sudah dijalankan (lihat remidi.md)."
              action={<Button variant="secondary" onClick={() => void refreshProfile()}><RefreshCw size={16} aria-hidden />Coba lagi</Button>} />
          ) : (
            <div className="grid gap-3" aria-busy="true"><Skeleton className="h-10" /><Skeleton className="h-10" /></div>
          )}
        </Card>

        <Card>
          <CardHeader icon={ShieldCheck} title="Privasi data" />
          <div className="space-y-3 text-sm text-muted">
            <p>Latihan, nutrisi, pemulihan, kebiasaan, dan rekomendasi disimpan di database dan dilindungi Row Level Security. Hanya akunmu yang bisa membacanya atau mengubahnya.</p>
            <p>Unduh salinan seluruh datamu kapan saja (JSON/CSV dan laporan lengkap) di <Link to="/data-center" className="text-emerald-400 underline underline-offset-2">Data Center</Link>. Sebelum menghapus akun, sebaiknya ekspor dulu.</p>
          </div>
        </Card>

        <Card>
          <CardHeader icon={LogOut} title="Sesi" />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted">Keluar dari perangkat ini. Datamu tetap tersimpan di akunmu.</p>
            <Button variant="secondary" onClick={() => void handleSignOut()}><LogOut size={16} aria-hidden />Keluar</Button>
          </div>
        </Card>

        <Card>
          <CardHeader icon={Trash2} title="Zona berbahaya" />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="max-w-md text-sm text-muted">
              Menghapus akun akan menghapus permanen profil, latihan, nutrisi, pemulihan, kebiasaan, dan rekomendasi.
            </p>
            <Button variant="danger" onClick={() => setConfirmOpen(true)}><Trash2 size={16} aria-hidden />Hapus akun</Button>
          </div>
        </Card>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        title="Hapus akun permanen?"
        description="Semua data ASCEND-mu akan dihapus dan tidak bisa dikembalikan."
        confirmLabel="Hapus permanen"
        danger
        loading={deleting}
        confirmDisabled={!canDelete}
        onConfirm={() => void handleDelete()}
        onCancel={closeConfirm}
      >
        <Field label={`Ketik "${CONFIRM_WORD}" untuk konfirmasi`} value={confirmText} autoComplete="off"
          onChange={e => setConfirmText(e.target.value)} />
      </ConfirmDialog>
    </>
  )
}
