'use client'

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { ReactNode } from 'react'

interface SensorCardProps {
  title: string
  value: number | null
  unit: string
  icon: ReactNode
  isLoading: boolean
}

export function SensorCard({ title, value, unit, icon, isLoading }: SensorCardProps) {
  const formattedValue =
    value !== null
      ? new Intl.NumberFormat(undefined, { maximumFractionDigits: 1, minimumFractionDigits: 0 }).format(value)
      : null

  return (
    <Card className="border-neutral-800 bg-neutral-900">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
        <div className="text-emerald-500 h-5 w-5">{icon}</div>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <Skeleton className="h-8 w-24 bg-neutral-800" />
        ) : value !== null ? (
          <div>
            <div className="text-3xl font-bold text-white">{formattedValue}</div>
            <p className="text-xs text-neutral-500">{unit}</p>
          </div>
        ) : (
          <div className="text-sm text-neutral-500">Aguardando dados...</div>
        )}
      </CardContent>
    </Card>
  )
}
