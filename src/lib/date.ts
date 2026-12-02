const LOCALE = 'id-ID'

export const greeting = (d = new Date()) => {
  const h = d.getHours()
  if (h < 11) return 'Selamat pagi'
  if (h < 15) return 'Selamat siang'
  if (h < 18) return 'Selamat sore'
  return 'Selamat malam'
}
export const longDate = (d = new Date()) =>
  d.toLocaleDateString(LOCALE, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

/** Tanggal ISO (YYYY-MM-DD) pada zona waktu tertentu. */
export function todayISO(tz?: string, now = new Date()): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now)
    return parts
  } catch {
    return toISO(now)
  }
}

export function toISO(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

/** Parse YYYY-MM-DD sebagai tanggal lokal siang hari (aman dari pergeseran DST/zona). */
export function parseISO(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, (m || 1) - 1, d || 1, 12)
}

export function addDays(iso: string, n: number): string {
  const d = parseISO(iso)
  d.setDate(d.getDate() + n)
  return toISO(d)
}

/** 1 = Senin … 7 = Minggu */
export function isoWeekday(iso: string): number {
  const w = parseISO(iso).getDay()
  return w === 0 ? 7 : w
}

export function weekStart(iso: string): string {
  return addDays(iso, -(isoWeekday(iso) - 1))
}

export function daysBetween(a: string, b: string): number {
  return Math.round((parseISO(b).getTime() - parseISO(a).getTime()) / 86_400_000)
}

/** Daftar tanggal inklusif dari `from` sampai `to`. */
export function dateRange(from: string, to: string): string[] {
  const out: string[] = []
  const n = daysBetween(from, to)
  for (let i = 0; i <= n && i < 1000; i++) out.push(addDays(from, i))
  return out
}

export const shortDate = (iso: string) =>
  parseISO(iso).toLocaleDateString(LOCALE, { day: 'numeric', month: 'short' })
export const dayName = (iso: string) =>
  parseISO(iso).toLocaleDateString(LOCALE, { weekday: 'long' })
export const fullDate = (iso: string) =>
  parseISO(iso).toLocaleDateString(LOCALE, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })

export const WEEKDAY_LABELS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min']
export const WEEKDAY_NAMES = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu']

export function formatMinutes(min: number | null | undefined): string {
  if (min == null) return '—'
  const h = Math.floor(min / 60)
  const m = Math.round(min % 60)
  return h ? `${h}j ${String(m).padStart(2, '0')}m` : `${m}m`
}

export function formatSeconds(s: number): string {
  if (s < 60) return `${s}d`
  const m = Math.floor(s / 60)
  const r = s % 60
  return r ? `${m}m ${r}d` : `${m}m`
}
