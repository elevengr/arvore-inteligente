'use client'

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { TrendingUp, AlertCircle } from 'lucide-react'
import type { PredictionData } from '@/types/sensors'

interface PredictionsCardProps { data: PredictionData | null; isLoading: boolean }

const LABELS: Record<keyof PredictionData, string> = {
  co: 'CO (ppm)', temperature: 'Temperatura (°C)', humidity: 'Umidade (%)',
}

export function PredictionsCard({ data, isLoading }: PredictionsCardProps) {
  if (isLoading) {
    return (
      <Card className="border-neutral-800 bg-neutral-900">
        <CardHeader><CardTitle className="flex items-center gap-2 text-sm"><TrendingUp className="h-4 w-4 text-blue-500" /> Previsão</CardTitle></CardHeader>
        <CardContent><Skeleton className="h-16 bg-neutral-800" /></CardContent>
      </Card>
    )
  }
  if (!data) {
    return (
      <Card className="border-neutral-800 bg-neutral-900">
        <CardHeader><CardTitle className="flex items-center gap-2 text-sm"><TrendingUp className="h-4 w-4 text-blue-500" /> Previsão</CardTitle></CardHeader>
        <CardContent><div className="flex items-center gap-2 text-sm text-neutral-500"><AlertCircle className="h-4 w-4" /> Aguardando...</div></CardContent>
      </Card>
    )
  }
  return (
    <Card className="border-neutral-800 bg-neutral-900">
      <CardHeader><CardTitle className="flex items-center gap-2 text-sm"><TrendingUp className="h-4 w-4 text-blue-500" /> Previsão dos Parâmetros</CardTitle></CardHeader>
      <CardContent>
        <div className="grid grid-cols-3 gap-4">
          {(Object.keys(LABELS) as (keyof PredictionData)[]).map(key => (
            <div key={key}>
              <span className="text-xs text-neutral-500">{LABELS[key]}</span>
              <p className="text-lg font-semibold text-white">{data[key] !== null ? data[key] : '—'}</p>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}
