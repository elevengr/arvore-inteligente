'use client'

import { useEffect, useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer,
} from 'recharts'

interface ParamErr { predicted: number; actual: number; absoluteError: number; percentageError: number }
interface ErrorPoint { timestamp: string; co: ParamErr; temperature: ParamErr; humidity: ParamErr }
interface ParamSum { mae: number; mape: number }
interface ErrSum { co: ParamSum; temperature: ParamSum; humidity: ParamSum }

const PARAMS: { key: keyof ErrSum; label: string; unit: string }[] = [
  { key: 'co', label: 'CO', unit: 'ppm' },
  { key: 'temperature', label: 'Temperatura', unit: '°C' },
  { key: 'humidity', label: 'Umidade', unit: '%' },
]

export function PredictionErrorChart() {
  const [data, setData] = useState<ErrorPoint[]>([])
  const [summary, setSummary] = useState<ErrSum | null>(null)
  const [param, setParam] = useState(0)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    let mounted = true
    async function fetchError() {
      try {
        const res = await fetch('/api/sensors/prediction-error', { cache: 'no-store' })
        if (!res.ok) return
        const json = await res.json()
        if (!mounted) return
        setData(json.data ?? [])
        setSummary(json.summary ?? null)
      } catch {}
      if (mounted) setIsLoading(false)
    }
    fetchError()
    const interval = setInterval(fetchError, 60_000)
    return () => { mounted = false; clearInterval(interval) }
  }, [])

  if (isLoading) {
    return (
      <Card className="border-neutral-800 bg-neutral-900">
        <CardHeader><CardTitle className="text-sm">Taxa de Erro do Modelo</CardTitle></CardHeader>
        <CardContent><Skeleton className="h-64 w-full bg-neutral-800" /></CardContent>
      </Card>
    )
  }
  if (data.length === 0) {
    return (
      <Card className="border-neutral-800 bg-neutral-900">
        <CardHeader><CardTitle className="text-sm">Taxa de Erro do Modelo</CardTitle></CardHeader>
        <CardContent><div className="flex h-40 items-center justify-center text-sm text-neutral-500">Aguardando dados de predição...</div></CardContent>
      </Card>
    )
  }

  const p = PARAMS[param]
  const chartData = data.map(d => ({
    time: new Date(d.timestamp).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
    previsto: (d[p.key] as ParamErr).predicted,
    real: (d[p.key] as ParamErr).actual,
  }))

  return (
    <Card className="border-neutral-800 bg-neutral-900">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm">Taxa de Erro do Modelo</CardTitle>
          <div className="flex gap-1">
            {PARAMS.map((q, i) => (
              <button key={q.key} onClick={() => setParam(i)}
                className={`text-xs px-2 py-0.5 rounded transition-colors ${param === i ? 'bg-emerald-600 text-white' : 'bg-neutral-800 text-neutral-400 hover:text-white'}`}
              >{q.label}</button>
            ))}
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
              <XAxis dataKey="time" hide />
              <YAxis stroke="#6b7280" style={{ fontSize: '11px' }} width={40} tickCount={6} />
              <Tooltip contentStyle={{ backgroundColor: '#1f2937', border: '1px solid #374151', borderRadius: '0.5rem', fontSize: '12px', padding: '6px 10px' }} labelStyle={{ color: '#fff' }} />
              <Line type="monotone" dataKey="previsto" stroke="#3b82f6" dot={false} strokeWidth={2} connectNulls name="Previsto" />
              <Line type="monotone" dataKey="real" stroke="#f97316" dot={false} strokeWidth={2} connectNulls name="Real" />
            </LineChart>
          </ResponsiveContainer>
        </div>
        {summary && (
          <div className="flex gap-4 mt-3 pt-3 border-t border-neutral-800">
            {PARAMS.map(q => {
              const s = summary[q.key]
              return (
                <div key={q.key} className={`flex items-center gap-1.5 ${q.key === p.key ? '' : 'opacity-40'}`}>
                  <span className="text-xs text-neutral-500">{q.label}</span>
                  <span className="text-sm font-bold text-white">{s.mape.toFixed(1)}%</span>
                </div>
              )
            })}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
