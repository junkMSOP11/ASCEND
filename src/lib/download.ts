export function downloadText(filename: string, content: string, mime: string) {
  // BOM agar Excel membaca UTF-8 pada CSV.
  const blob = new Blob([mime.includes('csv') ? '﻿' + content : content], { type: `${mime};charset=utf-8` })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url; a.download = filename
  document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
export const stamp = (d = new Date()) => d.toISOString().slice(0, 10)
