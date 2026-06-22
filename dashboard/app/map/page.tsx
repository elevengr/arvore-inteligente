'use client'

import { useEffect, useState, useRef, useCallback } from 'react'
import { DashboardHeader } from '@/components/dashboard-header'
import { pushLog } from '@/components/log-terminal'
import { Flame, AlertTriangle, AlertCircle } from 'lucide-react'

// ─── Tipos ───────────────────────────────────────────────────────────────────

interface TreeNode {
  id:        string
  nome:      string
  descricao: string
  lat:       number
  lng:       number
}

interface AffectedNode {
  nodeId:           string
  nome:             string
  fireProbability:  number
  velocidadeSubida: number
  windSpeed:        number
  windDirection:    number
  lat:              number
  lng:              number
}

interface INPEFocus {
  id:            string
  lat:           number
  lng:           number
  municipio:     string
  estado:        string
  distanciaKm:   number
  dataHora?:     string
  anguloGraus?:  number
}

interface WildfireAlert {
  nivel:             'SUSPEITA_LOCAL' | 'ALERTA_CONFIRMADO' | 'EMERGENCIA'
  nos_afetados:      AffectedNode[]
  recomendacoes:     string[]
  timestamp:         string
  direcao_estimada:  { lat: number; lng: number } | null
  aproximacaoRaioKm: number
  foco_inpe:         INPEFocus[]
}

interface WildfireResponse { status: string; alerta: WildfireAlert | null }

// ─── Constantes ───────────────────────────────────────────────────────────────

const POLL_MS = 20_000

// ─── Utilitários ──────────────────────────────────────────────────────────────

function alertIcon(nivel: WildfireAlert['nivel']) {
  if (nivel === 'EMERGENCIA')        return { icon: Flame,         color: 'text-red-500',    bg: 'bg-red-500/10 border-red-800',    label: 'Emergência'        }
  if (nivel === 'ALERTA_CONFIRMADO') return { icon: AlertTriangle, color: 'text-orange-500', bg: 'bg-orange-500/10 border-orange-800', label: 'Alerta Confirmado' }
  return                                    { icon: AlertCircle,   color: 'text-yellow-500', bg: 'bg-yellow-500/10 border-yellow-800', label: 'Suspeita Local'    }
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
  } catch { /* áudio não disponível */ }
}

function nodeColor(nodeId: string, alert: WildfireAlert | null): string {
  if (!alert) return '#10b981'
  const affected = alert.nos_afetados.some(n => n.nodeId === nodeId)
  if (!affected) return '#10b981'
  if (alert.nivel === 'EMERGENCIA')        return '#ef4444'
  if (alert.nivel === 'ALERTA_CONFIRMADO') return '#f97316'
  return '#eab308'
}

function makeIconHtml(nodeId: string, alert: WildfireAlert | null) {
  const color    = nodeColor(nodeId, alert)
  const isAlert  = alert?.nos_afetados.some(n => n.nodeId === nodeId)
  const pulse    = isAlert && alert?.nivel === 'EMERGENCIA'
    ? `animation: pulse 1s infinite;` : ''
  return `<div style="
    background: ${color};
    border: 3px solid #fff;
    border-radius: 50%;
    width: 36px; height: 36px;
    display: flex; align-items: center; justify-content: center;
    font-size: 18px;
    box-shadow: 0 2px 8px rgba(0,0,0,0.4);
    cursor: pointer;
    ${pulse}
  ">🌳</div>`
}

// ─── Componente principal ─────────────────────────────────────────────────────

export default function MapPage() {
  const mapRef         = useRef<HTMLDivElement>(null)
  const mapInstanceRef = useRef<any>(null)
  const markersRef     = useRef<Map<string, any>>(new Map())
  const nodesRef       = useRef<TreeNode[]>([])
  const inpeMarkersRef = useRef<any[]>([])
  const prevAlertRef   = useRef<WildfireAlert | null>(null)

  const [nodes,          setNodes]          = useState<TreeNode[]>([])
  const [wildfireAlert,  setWildfireAlert]  = useState<WildfireAlert | null>(null)
  const [countdown,      setCountdown]      = useState(POLL_MS / 1000)
  const [isOnline,       setIsOnline]       = useState(true)

  // ── Polling do alerta de incêndio ───────────────────────────────────────────
  const fetchWildfire = useCallback(async () => {
    try {
      const res = await fetch(`/api/sensors/wildfire`, { cache: 'no-store' })
      if (!res.ok) return
      const json: WildfireResponse = await res.json()
      setWildfireAlert(json.alerta)
      return json.alerta
    } catch {
      return null
    }
  }, [])

  // ── Mostra focos INPE no mapa ─────────────────────────────────────────────
  const updateFireMarkers = useCallback((alert: WildfireAlert | null, L: any, map: any) => {
    inpeMarkersRef.current.forEach(m => map.removeLayer(m))
    inpeMarkersRef.current = []

    if (!alert) return

    alert.foco_inpe?.forEach((foco: INPEFocus) => {
      const marker = L.circleMarker([foco.lat, foco.lng], {
        radius: 6,
        color: '#ef4444',
        fillColor: '#ef4444',
        fillOpacity: 0.8,
        weight: 1,
      }).addTo(map)
      marker.bindPopup(`
        <div style="font-family: sans-serif; font-size: 12px;">
          <strong>Foco INPE</strong><br/>
          ${foco.municipio} - ${foco.estado}<br/>
          ${foco.distanciaKm?.toFixed(1)} km de distância
        </div>
      `)
      inpeMarkersRef.current.push(marker)
    })
  }, [])

  // ── Atualiza cores dos marcadores ───────────────────────────────────────────
  const updateMarkerColors = useCallback((alert: WildfireAlert | null, L: any) => {
    markersRef.current.forEach((marker, nodeId) => {
      const icon = L.divIcon({
        html:       makeIconHtml(nodeId, alert),
        className:  '',
        iconSize:   [36, 36],
        iconAnchor: [18, 18],
        popupAnchor:[0, -22],
      })
      marker.setIcon(icon)
    })
  }, [])

  // ── Inicializa o mapa Leaflet ───────────────────────────────────────────────
  useEffect(() => {
    if (typeof window === 'undefined' || mapInstanceRef.current) return
    if ((mapRef.current as any)?._leaflet_id) return

    import('leaflet').then(async L => {
      delete (L.Icon.Default.prototype as any)._getIconUrl

      if ((mapRef.current as any)?._leaflet_id) return

      const map = L.map(mapRef.current!).setView([-20.2574, -42.0339], 13)
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        maxZoom: 19,
      }).addTo(map)

      try {
        const [nodesRes, initialAlert] = await Promise.all([
          fetch(`/api/sensors/nodes`, { cache: 'no-store' }),
          fetchWildfire(),
        ])

        if (!nodesRes.ok) throw new Error(`nodes: ${nodesRes.status}`)

        const { data: nodeData } = await nodesRes.json()
        const fetchedNodes: TreeNode[] = nodeData.map((n: any) => ({
          id: n.id, nome: n.name, descricao: n.descricao, lat: n.lat, lng: n.lng,
        }))
        setNodes(fetchedNodes)
        nodesRef.current = fetchedNodes

        fetchedNodes.forEach(node => {
          const icon = L.divIcon({
            html:       makeIconHtml(node.id, initialAlert ?? null),
            className:  '',
            iconSize:   [36, 36],
            iconAnchor: [18, 18],
            popupAnchor:[0, -22],
          })

          const marker = L.marker([node.lat, node.lng], { icon }).addTo(map)
          markersRef.current.set(node.id, marker)

          marker.bindPopup(`
            <div style="font-family: sans-serif; min-width: 160px;">
              <strong style="color: #10b981; font-size: 14px;">🌳 ${node.nome}</strong>
              <p style="margin: 4px 0 8px; color: #555; font-size: 12px;">${node.descricao}</p>
              <a
                href="/?nodeId=${node.id}"
                style="display:block;background:#10b981;color:white;border:none;padding:6px 12px;
                  border-radius:6px;cursor:pointer;font-size:12px;width:100%;text-align:center;
                  text-decoration:none;"
              >Ver dados</a>
            </div>
          `, { maxWidth: 220 })
        })

        pushLog('success', `${fetchedNodes.length} nós carregados no mapa`)
      } catch {
        setIsOnline(false)
        pushLog('error', 'Falha ao carregar mapa')
      }

      mapInstanceRef.current = { map, L }
    })

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.map.remove()
        mapInstanceRef.current = null
        markersRef.current.clear()
      }
      if (mapRef.current) {
        delete (mapRef.current as any)._leaflet_id
      }
    }
  }, [])

  // ── Atualiza cores + marcadores de fogo quando o alerta muda ──────────────
  useEffect(() => {
    const inst = mapInstanceRef.current
    if (!inst) return
    updateMarkerColors(wildfireAlert, inst.L)
    updateFireMarkers(wildfireAlert, inst.L, inst.map)

    const prev = prevAlertRef.current
    if (wildfireAlert && (!prev || prev.timestamp !== wildfireAlert.timestamp)) {
      const nomes = wildfireAlert.nos_afetados.map(n => n.nome).join(', ')
      pushLog('warn', `🔥 ${wildfireAlert.nivel} — ${nomes}`)
      playAlertSound(3)

      if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        new Notification(`🔥 ${wildfireAlert.nivel}`, {
          body: `Possível foco em: ${nomes}`,
          icon: '/icon.svg',
        })
      }
    }
    prevAlertRef.current = wildfireAlert
  }, [wildfireAlert, updateMarkerColors, updateFireMarkers])

  // ── Solicita permissão de notificação ──────────────────────────────────────
  useEffect(() => {
    if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
      Notification.requestPermission()
    }
  }, [])

  // ── Polling + countdown ──────────────────────────────────────────────────
  useEffect(() => {
    const pollAndReset = async () => {
      fetchWildfire()
      setCountdown(POLL_MS / 1000)
    }
    pollAndReset()
    const poll = setInterval(pollAndReset, POLL_MS)
    const tick = setInterval(() => setCountdown(s => Math.max(s - 1, 0)), 1000)
    return () => { clearInterval(poll); clearInterval(tick) }
  }, [fetchWildfire])

  return (
    <div className="min-h-screen bg-neutral-950 flex flex-col">
      <DashboardHeader isOnline={isOnline} />

      {/* Banner de alerta global */}
      {wildfireAlert && (
        <div className={`px-4 py-2 text-sm font-medium flex items-center gap-2 border-b ${alertIcon(wildfireAlert.nivel).bg}`}>
          <Flame className={`h-4 w-4 ${alertIcon(wildfireAlert.nivel).color}`} />
          <span className={alertIcon(wildfireAlert.nivel).color}>
            {alertIcon(wildfireAlert.nivel).label} detectado —
          </span>
          <span className="text-neutral-300">
            {wildfireAlert.nos_afetados.map(n => n.nome).join(', ')}
          </span>
        </div>
      )}

      {/* Countdown */}
      <div className="flex items-center justify-between px-4 py-1.5 border-b border-neutral-800 bg-neutral-950">
        <p className="text-xs text-neutral-500">
          Próxima atualização em{' '}
          <span className="font-semibold text-white">{countdown}s</span>
        </p>
      </div>

      {/* Mapa */}
      <div className="flex-1 relative">
        <div ref={mapRef} className="w-full h-full min-h-[calc(100vh-64px)]" />

        {/* Legenda */}
        <div className="absolute bottom-6 left-4 z-[1000] bg-neutral-900 border border-neutral-700 rounded-lg p-3 text-xs text-neutral-300 space-y-1">
          <p className="font-semibold text-white mb-2">Árvores monitoradas</p>
          {nodes.map(n => {
            const color = nodeColor(n.id, wildfireAlert)
            return (
              <a
                key={n.id}
                href={`/?nodeId=${n.id}`}
                className="flex items-center gap-2 hover:text-white transition-colors"
              >
                <div className="w-3 h-3 rounded-full flex-shrink-0" style={{ background: color }} />
                <span>{n.nome}</span>
              </a>
            )
          })}
          <div className="border-t border-neutral-700 pt-2 mt-2 space-y-1">
            <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-emerald-500" /> Normal</div>
            <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-yellow-500" /> Suspeita</div>
            <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-orange-500" /> Confirmado</div>
            <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-red-500" /> Emergência</div>
          </div>
        </div>
      </div>

      <style>{`
        @keyframes pulse {
          0%, 100% { box-shadow: 0 0 0 0 rgba(239,68,68,0.7); }
          50%       { box-shadow: 0 0 0 8px rgba(239,68,68,0); }
        }
      `}</style>
    </div>
  )
}
