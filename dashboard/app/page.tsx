'use client'

import { useEffect, useState, useRef } from 'react'
import { DashboardHeader } from '@/components/dashboard-header'
import { SensorsGrid } from '@/components/sensors-grid'
import { HistoryChart } from '@/components/history-chart'
import { PredictionsCard } from '@/components/predictions-card'
import { PredictionErrorChart } from '@/components/prediction-error-chart'
import { LogTerminal, pushLog } from '@/components/log-terminal'
import { Flame, AlertTriangle, AlertCircle } from 'lucide-react'
import type { SensorData, PredictionData } from '@/types/sensors'

interface TreeNode { id: string; nome: string; descricao: string; lat: number; lng: number }
interface WildfireAlert {
  nivel: 'SUSPEITA_LOCAL' | 'ALERTA_CONFIRMADO' | 'EMERGENCIA'
  nos_afetados: { nodeId: string; nome: string }[]
  recomendacoes: string[]
  timestamp: string
}

interface BackendSensorData { co: number; temperature: number; humidity: number }
interface BackendPredictionData { co: number; temperature: number; humidity: number }
interface ApiResponse<T> { status: string; data: T }
interface WildfireResponse { status: string; alerta: WildfireAlert | null }

const POLL_MS = 20_000
const EMPTY_SENSOR: SensorData = { co: null, temperature: null, humidity: null }

function mapSensor(d: BackendSensorData): SensorData {
  return { co: d.co ?? null, temperature: d.temperature ?? null, humidity: d.humidity ?? null }
}
function mapPrediction(d: BackendPredictionData): PredictionData {
  return { co: d.co ?? null, temperature: d.temperature ?? null, humidity: d.humidity ?? null }
}

function alertIcon(nivel: WildfireAlert['nivel']) {
  if (nivel === 'EMERGENCIA') return { icon: Flame, color: 'text-red-500', bg: 'bg-red-500/10 border-red-800', label: 'Emergência' }
  if (nivel === 'ALERTA_CONFIRMADO') return { icon: AlertTriangle, color: 'text-orange-500', bg: 'bg-orange-500/10 border-orange-800', label: 'Alerta Confirmado' }
  return { icon: AlertCircle, color: 'text-yellow-500', bg: 'bg-yellow-500/10 border-yellow-800', label: 'Suspeita Local' }
}

function playAlertSound(repeat = 1) {
  try {
    const ctx = new (window.AudioContext || (window as any).webkitAudioContext)()
    for (let i = 0; i < repeat; i++) {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.type = 'sine'
      osc.frequency.value = 880 + i * 120
      gain.gain.value = 0.3
      osc.start(ctx.currentTime + i * 0.25)
      osc.stop(ctx.currentTime + i * 0.25 + 0.2)
    }
  } catch {}
}

export default function Page() {
  const selectedNodeRef = useRef<TreeNode | null>(null)
  const prevAlertRef = useRef<WildfireAlert | null>(null)

  const [nodes, setNodes] = useState<TreeNode[]>([])
  const [selectedNode, setSelectedNode] = useState<TreeNode | null>(null)
  const [sensorData, setSensorData] = useState<SensorData | null>(null)
  const [historyData, setHistoryData] = useState<SensorData[]>([])
  const [predictionData, setPredictionData] = useState<PredictionData | null>(null)
  const [wildfireAlert, setWildfireAlert] = useState<WildfireAlert | null>(null)
  const [countdown, setCountdown] = useState(POLL_MS / 1000)
  const [isLoading, setIsLoading] = useState(false)
  const [isOnline, setIsOnline] = useState(true)

  const fetchWildfire = async () => {
    try {
      const res = await fetch('/api/sensors/wildfire', { cache: 'no-store' })
      if (!res.ok) return
      const json: WildfireResponse = await res.json()
      setWildfireAlert(json.alerta)
    } catch {}
  }

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch('/api/sensors/nodes', { cache: 'no-store' })
        if (!res.ok) return
        const { data } = await res.json()
        const fetchedNodes: TreeNode[] = data.map((n: any) => ({
          id: n.id, nome: n.name, descricao: n.descricao, lat: n.lat, lng: n.lng,
        }))
        setNodes(fetchedNodes)
        const params = new URLSearchParams(window.location.search)
        const nodeId = params.get('nodeId')
        const targetNode = nodeId ? fetchedNodes.find(n => n.id === nodeId) : null
        if (targetNode) handleSelectNode(targetNode)
        else if (fetchedNodes.length > 0) handleSelectNode(fetchedNodes[0])
        pushLog('success', `${fetchedNodes.length} nós carregados`)
      } catch { setIsOnline(false); pushLog('error', 'Falha ao carregar nós') }
    })()
  }, [])

  useEffect(() => {
    const prev = prevAlertRef.current
    if (wildfireAlert && (!prev || prev.timestamp !== wildfireAlert.timestamp)) {
      const nomes = wildfireAlert.nos_afetados.map(n => n.nome).join(', ')
      pushLog('warn', `🔥 ${wildfireAlert.nivel} — ${nomes}`)
      playAlertSound(3)
      if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        new Notification(`🔥 ${wildfireAlert.nivel}`, { body: `Possível foco em: ${nomes}`, icon: '/icon.svg' })
      }
    }
    prevAlertRef.current = wildfireAlert
  }, [wildfireAlert])

  useEffect(() => { selectedNodeRef.current = selectedNode }, [selectedNode])

  useEffect(() => {
    if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
      Notification.requestPermission()
    }
  }, [])

  useEffect(() => {
    const pollAndReset = async () => {
      fetchWildfire()
      setCountdown(POLL_MS / 1000)
      const node = selectedNodeRef.current
      if (!node) return
      try {
        const [latestRes, historyRes, predRes] = await Promise.all([
          fetch(`/api/sensors/node/${node.id}/latest`, { cache: 'no-store' }),
          fetch(`/api/sensors/node/${node.id}/history`, { cache: 'no-store' }),
          fetch(`/api/prediction/node/${node.id}/latest`, { cache: 'no-store' }),
        ])
        if (latestRes.ok) {
          const { data }: ApiResponse<BackendSensorData> = await latestRes.json()
          if (data) setSensorData(mapSensor(data))
        }
        if (historyRes.ok) {
          const { data }: ApiResponse<BackendSensorData[]> = await historyRes.json()
          if (data?.length) setHistoryData(data.map(mapSensor))
        }
        if (predRes.ok) {
          const { data }: ApiResponse<BackendPredictionData> = await predRes.json()
          if (data) setPredictionData(mapPrediction(data))
        }
      } catch {}
    }
    pollAndReset()
    const poll = setInterval(pollAndReset, POLL_MS)
    const tick = setInterval(() => setCountdown(s => Math.max(s - 1, 0)), 1000)
    return () => { clearInterval(poll); clearInterval(tick) }
  }, [])

  const handleSelectNode = async (node: TreeNode) => {
    setSelectedNode(node)
    setIsLoading(true)
    pushLog('info', `Carregando dados de "${node.nome}"...`)
    try {
      const [latestRes, historyRes, predRes] = await Promise.all([
        fetch(`/api/sensors/node/${node.id}/latest`, { cache: 'no-store' }),
        fetch(`/api/sensors/node/${node.id}/history`, { cache: 'no-store' }),
        fetch(`/api/prediction/node/${node.id}/latest`, { cache: 'no-store' }),
      ])
      if (latestRes.ok) {
        const { data }: ApiResponse<BackendSensorData> = await latestRes.json()
        if (data) setSensorData(mapSensor(data))
      }
      if (historyRes.ok) {
        const { data }: ApiResponse<BackendSensorData[]> = await historyRes.json()
        if (data?.length) setHistoryData(data.map(mapSensor))
      }
      if (predRes.ok) {
        const { data }: ApiResponse<BackendPredictionData> = await predRes.json()
        if (data) setPredictionData(mapPrediction(data))
      }
      pushLog('success', `Dados de "${node.nome}" carregados`)
    } catch { setIsOnline(false); pushLog('error', `Falha ao carregar dados de "${node.nome}"`) }
    finally { setIsLoading(false) }
  }

  return (
    <div className="min-h-screen bg-neutral-950 flex flex-col">
      <DashboardHeader isOnline={isOnline} />

      {wildfireAlert && (
        <div className={`px-4 py-2 text-sm font-medium flex items-center gap-2 border-b ${alertIcon(wildfireAlert.nivel).bg}`}>
          <Flame className={`h-4 w-4 ${alertIcon(wildfireAlert.nivel).color}`} />
          <span className={alertIcon(wildfireAlert.nivel).color}>{alertIcon(wildfireAlert.nivel).label} detectado —</span>
          <span className="text-neutral-300">{wildfireAlert.nos_afetados.map(n => n.nome).join(', ')}</span>
        </div>
      )}

      <div className="flex items-center justify-between px-4 py-2 border-b border-neutral-800 bg-neutral-950">
        <p className="text-xs text-neutral-500">Próxima atualização em <span className="font-semibold text-white">{countdown}s</span></p>
        <div className="flex items-center gap-2">
          <span className="text-xs text-neutral-500 font-medium">Nó:</span>
          {nodes.map(n => (
            <button key={n.id} onClick={() => handleSelectNode(n)}
              className={`text-xs px-3 py-1.5 rounded-full transition-colors ${selectedNode?.id === n.id ? 'bg-emerald-600 text-white' : 'bg-neutral-800 text-neutral-400 hover:bg-neutral-700'}`}
            >{n.nome}</button>
          ))}
        </div>
      </div>

      {selectedNode && (
        <div className="flex-1 p-4 md:p-6 max-w-5xl mx-auto w-full space-y-4">
          <SensorsGrid data={sensorData ?? EMPTY_SENSOR} isLoading={isLoading} />
          <PredictionsCard data={predictionData} isLoading={isLoading} />
          <HistoryChart data={historyData} isLoading={isLoading} />
          <PredictionErrorChart />
          <LogTerminal />
        </div>
      )}
    </div>
  )
}
