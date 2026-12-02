import { Hammer } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'

/** Route placeholder for modules scheduled in later stages. Replaced stage by stage. */
export default function Upcoming({ title, stage, summary }: { title: string; stage: number; summary: string }) {
  return (
    <>
      <PageHeader eyebrow={`Stage ${stage}`} title={title} subtitle={summary} />
      <Card><EmptyState icon={Hammer} title="Modul belum tersedia" hint={`Dijadwalkan pada Stage ${stage} sesuai alur pengembangan.`} /></Card>
    </>
  )
}
