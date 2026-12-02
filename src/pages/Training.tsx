import { useMemo, useState } from 'react'
import { PageHeader } from '@/components/layout/PageHeader'
import { ErrorBanner, ListSkeleton, Tabs } from '@/components/ui/Inputs'
import { ExerciseLibrary } from '@/features/training/ExerciseLibrary'
import { History } from '@/features/training/History'
import { Plans } from '@/features/training/Plans'
import { Records } from '@/features/training/Records'
import { SessionLogger } from '@/features/training/SessionLogger'
import { listExercises } from '@/lib/data/exercises'
import { listPlans } from '@/lib/data/plans'
import { listSessionsWithSets } from '@/lib/data/sessions'
import { useQuery } from '@/lib/hooks/useQuery'
import { computeRecords } from '@/lib/stats'

type Tab = 'log' | 'history' | 'plans' | 'library' | 'records'

export default function Training() {
  const [tab, setTab] = useState<Tab>('log')
  const [preset, setPreset] = useState<string | null>(null)
  const q = useQuery(async () => {
    const [exercises, p, sessions] = await Promise.all([listExercises(), listPlans(), listSessionsWithSets()])
    return { exercises, plans: p.plans, items: p.items, sessions }
  }, [])
  const records = useMemo(() => computeRecords(q.data?.sessions ?? []), [q.data])

  return (
    <>
      <PageHeader eyebrow="Training" title="Latihan" subtitle="Rencanakan, catat, dan lihat perkembanganmu dari waktu ke waktu." />
      <Tabs value={tab} onChange={setTab} tabs={[
        { id: 'log', label: 'Catat sesi' }, { id: 'history', label: 'Riwayat' }, { id: 'plans', label: 'Plan' },
        { id: 'library', label: 'Exercise' }, { id: 'records', label: 'Rekor & progres' }]} />
      {q.error && <ErrorBanner message={q.error} onRetry={q.reload} />}
      {q.loading && !q.data ? <ListSkeleton /> : q.data && (
        <>
          {tab === 'log' && <SessionLogger exercises={q.data.exercises} plans={q.data.plans} items={q.data.items} records={records}
            presetPlanId={preset} onSaved={() => { setPreset(null); q.reload(); setTab('history') }} />}
          {tab === 'history' && <History sessions={q.data.sessions} exercises={q.data.exercises} plans={q.data.plans} onChange={q.reload} />}
          {tab === 'plans' && <Plans plans={q.data.plans} items={q.data.items} exercises={q.data.exercises} onChange={q.reload}
            onStart={id => { setPreset(id); setTab('log') }} />}
          {tab === 'library' && <ExerciseLibrary exercises={q.data.exercises} onChange={q.reload} />}
          {tab === 'records' && <Records sessions={q.data.sessions} exercises={q.data.exercises} />}
        </>)}
    </>
  )
}
