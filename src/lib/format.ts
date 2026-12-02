/** Parsing input form → angka. String kosong = null. NaN = undefined (tidak valid). */
export function parseNum(v: string): number | null | undefined {
  const t = v.trim().replace(',', '.')
  if (t === '') return null
  const n = Number(t)
  return Number.isFinite(n) ? n : undefined
}
export function parseIntStrict(v: string): number | null | undefined {
  const n = parseNum(v)
  if (n == null) return n
  return Number.isInteger(n) ? n : undefined
}
export const nz = (s: string | null | undefined) => (s && s.trim() ? s.trim() : null)
export const fmt1 = (n: number) => (Math.round(n * 10) / 10).toString().replace('.', ',')
