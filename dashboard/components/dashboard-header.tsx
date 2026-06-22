'use client'

import { Badge } from '@/components/ui/badge'
import { Activity, Shield, Map as MapIcon, LayoutDashboard } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

export function DashboardHeader({ isOnline }: { isOnline: boolean }) {
  const pathname = usePathname()
  const isMap = pathname === '/map'

  return (
    <div className="border-b border-neutral-800 bg-neutral-950 px-3 py-3 md:px-6 md:py-4">

      {/* Desktop */}
      <div className="hidden md:flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Activity className="h-6 w-6 text-emerald-500" />
          <h1 className="text-2xl font-bold text-white">Monitoramento Ambiental</h1>
        </div>

        <div className="flex items-center gap-4">
          <nav className="flex items-center gap-1 bg-neutral-900 rounded-lg p-1 border border-neutral-800">
            <Link
              href="/"
              className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors flex items-center gap-1.5 ${
                !isMap ? 'bg-neutral-700 text-white' : 'text-neutral-500 hover:text-neutral-300'
              }`}
            >
              <LayoutDashboard className="h-3.5 w-3.5" />
              Dashboard
            </Link>
            <Link
              href="/map"
              className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors flex items-center gap-1.5 ${
                isMap ? 'bg-neutral-700 text-white' : 'text-neutral-500 hover:text-neutral-300'
              }`}
            >
              <MapIcon className="h-3.5 w-3.5" />
              Mapa
            </Link>
            <Link
              href="/admin"
              className="px-2 py-1.5 rounded-md text-xs font-medium text-neutral-600 hover:text-neutral-400 transition-colors"
              title="Painel Admin"
            >
              <Shield className="h-3 w-3" />
            </Link>
          </nav>

          <Badge
            className={`flex items-center gap-2 ${
              isOnline ? 'bg-emerald-500/20 text-emerald-500' : 'bg-red-500/20 text-red-500'
            }`}
          >
            <div className={`h-2 w-2 rounded-full ${isOnline ? 'bg-emerald-500' : 'bg-red-500'}`} />
            {isOnline ? 'Online' : 'Offline'}
          </Badge>
        </div>
      </div>

      {/* Mobile */}
      <div className="md:hidden space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Activity className="h-5 w-5 text-emerald-500" />
            <h1 className="text-lg font-bold text-white">Monitoramento</h1>
          </div>
          <Badge
            className={`flex items-center gap-1 text-xs ${
              isOnline ? 'bg-emerald-500/20 text-emerald-500' : 'bg-red-500/20 text-red-500'
            }`}
          >
            <div className={`h-1.5 w-1.5 rounded-full ${isOnline ? 'bg-emerald-500' : 'bg-red-500'}`} />
            {isOnline ? 'Online' : 'Offline'}
          </Badge>
        </div>

        <nav className="flex items-center gap-1 bg-neutral-900 rounded-lg p-1 border border-neutral-800">
          <Link
            href="/"
            className={`flex-1 text-center px-2 py-1.5 rounded-md text-xs font-medium transition-colors ${
              !isMap ? 'bg-neutral-700 text-white' : 'text-neutral-500 hover:text-neutral-300'
            }`}
          >
            Dashboard
          </Link>
          <Link
            href="/map"
            className={`flex-1 text-center px-2 py-1.5 rounded-md text-xs font-medium transition-colors ${
              isMap ? 'bg-neutral-700 text-white' : 'text-neutral-500 hover:text-neutral-300'
            }`}
          >
            Mapa
          </Link>
          <Link
            href="/admin"
            className="px-2 py-1.5 rounded-md text-xs text-neutral-600 justify-center flex items-center"
            title="Painel Admin"
          >
            <Shield className="h-3 w-3" />
          </Link>
        </nav>
      </div>

    </div>
  )
}
