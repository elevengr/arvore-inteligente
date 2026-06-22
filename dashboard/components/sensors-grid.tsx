'use client'

import { SensorCard } from '@/components/sensor-card'
import { Cloud, Thermometer, Droplets } from 'lucide-react'
import type { SensorData } from '@/types/sensors'

interface SensorsGridProps { data: SensorData; isLoading: boolean }

export function SensorsGrid({ data, isLoading }: SensorsGridProps) {
  return (
    <div className="grid gap-4 md:grid-cols-3">
      <SensorCard title="CO" value={data.co} unit="ppm" icon={<Cloud className="h-5 w-5" />} isLoading={isLoading} />
      <SensorCard title="Temperatura" value={data.temperature} unit="°C" icon={<Thermometer className="h-5 w-5" />} isLoading={isLoading} />
      <SensorCard title="Umidade" value={data.humidity} unit="%" icon={<Droplets className="h-5 w-5" />} isLoading={isLoading} />
    </div>
  )
}
