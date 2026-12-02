import { useEffect, useRef } from 'react'
import { Button } from './Button'

interface Props {
  open: boolean; title: string; description?: string
  confirmLabel?: string; danger?: boolean; loading?: boolean
  onConfirm: () => void; onCancel: () => void
}

export function ConfirmDialog({ open, title, description, confirmLabel = 'Konfirmasi', danger, loading, onConfirm, onCancel }: Props) {
  const cancelRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!open) return
    cancelRef.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onCancel()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onCancel])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-[70] grid place-items-center bg-black/70 p-4 backdrop-blur-sm" onClick={onCancel}>
      <div role="alertdialog" aria-modal="true" aria-labelledby="cd-title" onClick={e => e.stopPropagation()}
        className="card w-full max-w-sm animate-fade-up bg-surface p-6">
        <h3 id="cd-title" className="font-display text-2xl font-semibold">{title}</h3>
        {description && <p className="mt-2 text-sm text-muted">{description}</p>}
        <div className="mt-6 flex justify-end gap-2">
          <Button ref={cancelRef} variant="ghost" onClick={onCancel}>Batal</Button>
          <Button variant={danger ? 'danger' : 'primary'} loading={loading} onClick={onConfirm}>{confirmLabel}</Button>
        </div>
      </div>
    </div>
  )
}
