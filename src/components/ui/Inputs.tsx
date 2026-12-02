import { forwardRef, useId, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import clsx from 'clsx'

interface BaseProps { label: string; error?: string; hint?: ReactNode }

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement> & BaseProps>(function Select(
  { label, error, hint, id, className, children, ...rest }, ref,
) {
  const auto = useId(); const fid = id ?? auto
  return (
    <div className="space-y-1.5">
      <label htmlFor={fid} className="label block">{label}</label>
      <select ref={ref} id={fid} aria-invalid={error ? true : undefined} className={clsx('input appearance-none', error && 'border-danger', className)} {...rest}>{children}</select>
      {error ? <p className="text-xs text-danger">{error}</p> : hint ? <p className="text-xs text-muted">{hint}</p> : null}
    </div>
  )
})

export const TextArea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement> & BaseProps>(function TextArea(
  { label, error, hint, id, className, ...rest }, ref,
) {
  const auto = useId(); const fid = id ?? auto
  return (
    <div className="space-y-1.5">
      <label htmlFor={fid} className="label block">{label}</label>
      <textarea ref={ref} id={fid} aria-invalid={error ? true : undefined} className={clsx('input min-h-[88px] resize-y', error && 'border-danger', className)} {...rest} />
      {error ? <p className="text-xs text-danger">{error}</p> : hint ? <p className="text-xs text-muted">{hint}</p> : null}
    </div>
  )
})

/** Pilihan satu-dari-beberapa berbentuk tombol (mis. skala 1–5). */
export function Scale({ label, value, onChange, max = 5, lowLabel, highLabel }: {
  label: string; value: number | null; onChange: (v: number | null) => void; max?: number; lowLabel?: string; highLabel?: string
}) {
  return (
    <div className="space-y-1.5" role="group" aria-label={label}>
      <span className="label block">{label}</span>
      <div className="flex gap-1.5">
        {Array.from({ length: max }, (_, i) => i + 1).map(n => (
          <button key={n} type="button" aria-pressed={value === n} onClick={() => onChange(value === n ? null : n)}
            className={clsx('min-h-[44px] flex-1 rounded-lg border text-sm font-semibold transition-colors',
              value === n ? 'border-emerald-500 bg-emerald-500/15 text-emerald-400' : 'border-line bg-raised text-muted hover:text-fg')}>
            {n}
          </button>
        ))}
      </div>
      {(lowLabel || highLabel) && <div className="flex justify-between text-[11px] text-muted"><span>{lowLabel}</span><span>{highLabel}</span></div>}
    </div>
  )
}

export function Tabs<T extends string>({ tabs, value, onChange }: { tabs: { id: T; label: string }[]; value: T; onChange: (t: T) => void }) {
  return (
    <div role="tablist" className="mb-6 flex gap-1 overflow-x-auto rounded-xl border border-line bg-surface/80 p-1">
      {tabs.map(t => (
        <button key={t.id} role="tab" aria-selected={value === t.id} onClick={() => onChange(t.id)}
          className={clsx('min-h-[40px] shrink-0 flex-1 whitespace-nowrap rounded-lg px-4 text-sm font-semibold transition-colors',
            value === t.id ? 'bg-emerald-500/15 text-emerald-400' : 'text-muted hover:text-fg')}>
          {t.label}
        </button>
      ))}
    </div>
  )
}

export function ErrorBanner({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">
      <span>{message}</span>
      {onRetry && <button onClick={onRetry} className="shrink-0 font-semibold underline underline-offset-2">Coba lagi</button>}
    </div>
  )
}

export function Badge({ children, tone = 'muted' }: { children: ReactNode; tone?: 'muted' | 'good' | 'warn' | 'danger' }) {
  const t = {
    muted: 'border-line text-muted', good: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-400',
    warn: 'border-warn/40 bg-warn/10 text-warn', danger: 'border-danger/40 bg-danger/10 text-danger',
  }[tone]
  return <span className={clsx('inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold', t)}>{children}</span>
}

export function ListSkeleton({ rows = 3 }: { rows?: number }) {
  return <div className="space-y-3" aria-busy="true" aria-label="Memuat">{Array.from({ length: rows }, (_, i) => (
    <div key={i} className="h-16 animate-pulse rounded-xl bg-raised" />))}</div>
}
