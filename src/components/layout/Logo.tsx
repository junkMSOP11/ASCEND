export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-emerald-500 text-ink shadow-glow" aria-hidden>
        <svg viewBox="0 0 32 32" width="20" height="20"><path d="M8 23 16 8l8 15h-4l-4-8-4 8z" fill="currentColor" /></svg>
      </span>
      {!compact && (
        <div className="leading-none">
          <p className="font-display text-2xl font-bold tracking-[0.18em]">ASCEND</p>
          <p className="mt-1 whitespace-nowrap text-[9px] font-semibold tracking-[0.1em] text-muted">BUILD STRENGTH. BUILD CONSISTENCY.</p>
        </div>
      )}
    </div>
  )
}
