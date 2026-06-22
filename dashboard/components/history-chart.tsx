'use client'

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer,
} from 'recharts'
import type { SensorData } from '@/types/sensors'

interface HistoryChartProps { data: SensorData[]; isLoading: boolean }

const CHARTS = [
  { key: 'co' as const, label: 'CO (ppm)', color: '#3b82f6' },
  { key: 'temperature' as const, label: 'Temperatura (°C)', color: '#f97316' },
  { key: 'humidity' as const, label: 'Umidade (%)', color: '#06b6d4' },
]

function MiniChart({ data, label, color }: { data: { index: number; value: number | undefined }[]; label: string; color: string }) {
  if (data.length === 0) return null
  return (
    <div className="space-y-1">
      <p className="text-xs text-neutral-400 font-medium">{label}</p>
      <ResponsiveContainer width="100%" height={90}>
        <LineChart data={data}>
          <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
          <XAxis dataKey="index" hide />
          <YAxis stroke="#6b7280" style={{ fontSize: '10px' }} width={36} tickCount={4} />
          <Tooltip contentStyle={{ backgroundColor: '#1f2937', border: '1px solid #374151', borderRadius: '0.5rem', fontSize: '12px' }} labelStyle={{ color: '#fff' }} />
          <Line type="monotone" dataKey="value" stroke={color} dot={false} strokeWidth={2} connectNulls />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}

export function HistoryChart({ data, isLoading }: HistoryChartProps) {
  if (isLoading) {
    return (
      <Card className="border-neutral-800 bg-neutral-900">
        <CardHeader><CardTitle className="text-sm">Histórico de Sensores</CardTitle></CardHeader>
        <CardContent><Skeleton className="h-80 w-full bg-neutral-800" /></CardContent>
      </Card>
    )
  }
  if (data.length === 0) {
    return (
      <Card className="border-neutral-800 bg-neutral-900">
        <CardHeader><CardTitle className="text-sm">Histórico de Sensores</CardTitle></CardHeader>
        <CardContent><div className="flex h-80 items-center justify-center text-neutral-500">Aguardando dados...</div></CardContent>
      </Card>
    )
  }
  return (
    <Card className="border-neutral-800 bg-neutral-900">
      <CardHeader className="pb-3"><CardTitle className="text-sm">Histórico de Sensores</CardTitle></CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {CHARTS.map(chart => {
            const chartData = data.slice(-100).map((item, i) => ({
              index: i + 1,
              value: item[chart.key] ?? undefined,
            }))
            return <MiniChart key={chart.key} data={chartData} label={chart.label} color={chart.color} />
          })}
        </div>
      </CardContent>
    </Card>
  )
}
