import { Compass } from 'lucide-react'
import { Link } from 'react-router-dom'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'

export default function NotFound() {
  return (
    <>
      <PageHeader title="Halaman tidak ditemukan" />
      <Card><EmptyState icon={Compass} title="Alamat ini tidak ada" hint="Gunakan navigasi atau kembali ke Dashboard." action={<Link to="/"><Button variant="secondary">Ke Dashboard</Button></Link>} /></Card>
    </>
  )
}
