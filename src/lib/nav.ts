import { LayoutDashboard, Dumbbell, Apple, Moon, CheckCircle2, LineChart, Sparkles, Database, Settings } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

export interface NavItem { to: string; label: string; icon: LucideIcon; primary?: boolean }

export const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, primary: true },
  { to: '/training', label: 'Training', icon: Dumbbell, primary: true },
  { to: '/nutrition', label: 'Nutrition', icon: Apple, primary: true },
  { to: '/recovery', label: 'Recovery', icon: Moon, primary: true },
  { to: '/habits', label: 'Habits', icon: CheckCircle2 },
  { to: '/analytics', label: 'Analytics', icon: LineChart },
  { to: '/ai-coach', label: 'AI Coach', icon: Sparkles },
  { to: '/data-center', label: 'Data Center', icon: Database },
  { to: '/settings', label: 'Settings', icon: Settings },
]
