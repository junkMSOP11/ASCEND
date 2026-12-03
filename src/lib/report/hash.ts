export async function sha256Hex(s: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('')
}
const norm = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim()
/** Hash isi rekomendasi untuk deteksi duplikasi (tidak peka huruf besar/kecil & spasi). */
export const recHash = (category: string, title: string, body: string) => sha256Hex(`${category}|${norm(title)}|${norm(body)}`)
