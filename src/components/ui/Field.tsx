import { forwardRef, useId, type InputHTMLAttributes, type ReactNode } from 'react'
import clsx from 'clsx'

interface Props extends InputHTMLAttributes<HTMLInputElement> {
  label: string
  error?: string
  hint?: ReactNode
}

/** Input berlabel dengan pesan error/hint yang terhubung ke aria-describedby. */
export const Field = forwardRef<HTMLInputElement, Props>(function Field(
  { label, error, hint, id, className, ...rest }, ref,
) {
  const autoId = useId()
  const fieldId = id ?? autoId
  const msgId = `${fieldId}-msg`
  return (
    <div className="space-y-1.5">
      <label htmlFor={fieldId} className="label block">{label}</label>
      <input
        ref={ref}
        id={fieldId}
        aria-invalid={error ? true : undefined}
        aria-describedby={error || hint ? msgId : undefined}
        className={clsx('input', error && 'border-danger focus:border-danger', className)}
        {...rest}
      />
      {error
        ? <p id={msgId} className="text-xs text-danger">{error}</p>
        : hint ? <p id={msgId} className="text-xs text-muted">{hint}</p> : null}
    </div>
  )
})
