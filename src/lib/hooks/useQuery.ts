import { useCallback, useEffect, useRef, useState } from 'react'
import { errMsg } from '@/lib/db'

export interface QueryState<T> {
  data: T | undefined
  loading: boolean
  error: string | null
  reload: () => void
}

/** Memuat data async dengan status loading/error dan reload manual. `deps` memicu muat ulang. */
export function useQuery<T>(fn: () => Promise<T>, deps: unknown[]): QueryState<T> {
  const [data, setData] = useState<T>()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [tick, setTick] = useState(0)
  const fnRef = useRef(fn)
  fnRef.current = fn

  useEffect(() => {
    let live = true
    setLoading(true)
    fnRef.current()
      .then(d => { if (live) { setData(d); setError(null) } })
      .catch(e => { if (live) setError(errMsg(e, 'Data gagal dimuat.')) })
      .finally(() => { if (live) setLoading(false) })
    return () => { live = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick])

  const reload = useCallback(() => setTick(t => t + 1), [])
  return { data, loading, error, reload }
}
