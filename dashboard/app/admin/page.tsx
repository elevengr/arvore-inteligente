'use client'

import { useState, useEffect, useCallback } from 'react'
import { DashboardHeader } from '@/components/dashboard-header'
import { Flame, Send, Shield, Eye, EyeOff, LogOut, AlertTriangle, AlertCircle, Trash2, RefreshCw, MapPin } from 'lucide-react'

const ADMIN_PASSWORD = process.env.NEXT_PUBLIC_ADMIN_PASSWORD || 'admin123'

interface NodeOption {
  id: string
  nome: string
  lat: number
  lng: number
}

const NODES: NodeOption[] = [
  { id: 'station_center', nome: 'Estação Central / Manhuaçu', lat: -20.25637, lng: -42.03442 },
]

interface WildfireAlert {
  nivel: string
  nos_afetados: { nodeId: string; nome: string }[]
  direcao_estimada: { lat: number; lng: number } | null
  aproximacaoRaioKm: number
  timestamp: string
  origem?: string
}

export default function AdminPage() {
  const [authed, setAuthed] = useState(false)
  const [password, setPassword] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [pwError, setPwError] = useState(false)

  // Estado do formulário
  const [nivel, setNivel] = useState<'SUSPEITA_LOCAL' | 'ALERTA_CONFIRMADO' | 'EMERGENCIA'>('SUSPEITA_LOCAL')
  const [selectedNodes, setSelectedNodes] = useState<string[]>(['station_center'])
  const [deltaCo2, setDeltaCo2] = useState('85')
  const [deltaPm25, setDeltaPm25] = useState('120')
  const [velSubida, setVelSubida] = useState('2.5')
  const [fireLat, setFireLat] = useState('-20.256')
  const [fireLng, setFireLng] = useState('-42.034')
  const [useFireLoc, setUseFireLoc] = useState(true)
  const [result, setResult] = useState<{ status: string; message: string } | null>(null)
  const [sending, setSending] = useState(false)

  // Status vivo do alerta
  const [currentAlert, setCurrentAlert] = useState<WildfireAlert | null>(null)
  const [statusLoading, setStatusLoading] = useState(false)
  const [history, setHistory] = useState<{ nivel: string; nomes: string; timestamp: string }[]>([])

  // Auto-login se já autenticou na sessão
  useEffect(() => {
    const cached = sessionStorage.getItem('admin_auth')
    if (cached === 'true') setAuthed(true)
  }, [])

  const fetchStatus = useCallback(async () => {
    setStatusLoading(true)
    try {
      const res = await fetch('/api/sensors/wildfire', { cache: 'no-store' })
      if (!res.ok) return
      const json = await res.json()
      setCurrentAlert(json.alerta)
    } catch { /* ignora */ }
    setStatusLoading(false)
  }, [])

  const clearAlert = async () => {
    try {
      await fetch('/api/webhook/clear', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ adminPassword: ADMIN_PASSWORD }) })
      setCurrentAlert(null)
      setResult({ status: 'sucesso', message: 'Alerta removido' })
    } catch (err: any) {
      setResult({ status: 'erro', message: err.message })
    }
  }

  function handleLogin(e: React.FormEvent) {
    e.preventDefault()
    if (password === ADMIN_PASSWORD) {
      setAuthed(true)
      setPwError(false)
      sessionStorage.setItem('admin_auth', 'true')
    } else {
      setPwError(true)
    }
  }

  function logout() {
    setAuthed(false)
    sessionStorage.removeItem('admin_auth')
  }

  function toggleNode(id: string) {
    setSelectedNodes(prev =>
      prev.includes(id) ? prev.filter(n => n !== id) : [...prev, id]
    )
  }

  function fillScenario(scenario: 'suspeita' | 'confirmado' | 'emergencia') {
    switch (scenario) {
      case 'suspeita':
        setSelectedNodes(['station_center'])
        setNivel('SUSPEITA_LOCAL')
        setDeltaCo2('85')
        setDeltaPm25('120')
        setVelSubida('2.5')
        break
      case 'confirmado':
        setSelectedNodes(['station_center'])
        setNivel('ALERTA_CONFIRMADO')
        setDeltaCo2('150')
        setDeltaPm25('200')
        setVelSubida('5.0')
        break
      case 'emergencia':
        setSelectedNodes(['station_center'])
        setNivel('EMERGENCIA')
        setDeltaCo2('300')
        setDeltaPm25('400')
        setVelSubida('12.0')
        break
    }
  }

  async function sendAlert() {
    setSending(true)
    setResult(null)

    const nos_afetados = selectedNodes.map(id => {
      const node = NODES.find(n => n.id === id)!
      return {
        nodeId: id,
        nome: node.nome,
        deltaCo2Pct: parseFloat(deltaCo2),
        deltaPm25Pct: parseFloat(deltaPm25),
        velocidadeSubida: parseFloat(velSubida),
        windSpeed: 15,
        windDirection: 270,
        lat: node.lat,
        lng: node.lng,
      }
    })

    const body: any = {
      nivel,
      nos_afetados,
      adminPassword: ADMIN_PASSWORD,
      recomendacoes: [
        `Monitorar continuamente os nós afetados: ${nos_afetados.map(n => n.nome).join(', ')}.`,
        'Alertar Secretaria Municipal de Meio Ambiente.',
        'Recomendar à população que evite atividade física ao ar livre.',
      ],
    }

    if (useFireLoc) {
      body.direcao_estimada = { lat: parseFloat(fireLat), lng: parseFloat(fireLng) }
    }

    try {
      const res = await fetch('/api/webhook/wildfire', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const data = await res.json()
      setResult({ status: res.ok ? 'sucesso' : 'erro', message: data.message || JSON.stringify(data) })
      if (res.ok) {
        setHistory(prev => [{
          nivel,
          nomes: nos_afetados.map(n => n.nome).join(', '),
          timestamp: new Date().toLocaleString('pt-BR'),
        }, ...prev.slice(0, 9)])
      }
      await fetchStatus()
    } catch (err: any) {
      setResult({ status: 'erro', message: err.message })
    } finally {
      setSending(false)
    }
  }

  if (!authed) {
    return (
      <div className="min-h-screen bg-neutral-950 flex items-center justify-center">
        <form onSubmit={handleLogin} className="bg-neutral-900 border border-neutral-800 rounded-xl p-8 w-full max-w-sm space-y-6">
          <div className="flex items-center gap-3 justify-center">
            <Shield className="h-8 w-8 text-emerald-500" />
            <h1 className="text-2xl font-bold text-white">Painel Admin</h1>
          </div>

          <div className="relative">
            <input
              type={showPw ? 'text' : 'password'}
              value={password}
              onChange={e => { setPassword(e.target.value); setPwError(false) }}
              placeholder="Senha"
              className={`w-full bg-neutral-800 border ${pwError ? 'border-red-500' : 'border-neutral-700'} rounded-lg px-4 py-3 text-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 pr-10`}
              autoFocus
            />
            <button type="button" onClick={() => setShowPw(!showPw)} className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-neutral-300">
              {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>

          {pwError && <p className="text-red-400 text-xs -mt-4">Senha incorreta</p>}

          <button type="submit" className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-medium rounded-lg px-4 py-3 text-sm transition-colors">
            Entrar
          </button>
        </form>
      </div>
    )
  }

  const nivelIcon = nivel === 'EMERGENCIA' ? Flame : nivel === 'ALERTA_CONFIRMADO' ? AlertTriangle : AlertCircle
  const nivelColor = nivel === 'EMERGENCIA' ? 'text-red-500' : nivel === 'ALERTA_CONFIRMADO' ? 'text-orange-500' : 'text-yellow-500'

  return (
    <div className="min-h-screen bg-neutral-950">
      <DashboardHeader isOnline={true} />

      <div className="flex items-center justify-between px-4 py-3 border-b border-neutral-800">
        <div className="flex items-center gap-2">
          <Shield className="h-5 w-5 text-emerald-500" />
          <h1 className="text-lg font-bold text-white">Painel de Testes</h1>
        </div>
        <button onClick={logout} className="flex items-center gap-1.5 text-xs text-neutral-500 hover:text-red-400 transition-colors">
          <LogOut className="h-3.5 w-3.5" /> Sair
        </button>
      </div>

      <main className="p-4 md:p-6 max-w-2xl mx-auto space-y-8">

        {/* ── Status vivo do alerta ─────────────────────────────────────── */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-neutral-400 uppercase tracking-wider">Status do Alerta</h2>
            <div className="flex items-center gap-2">
              <button onClick={fetchStatus} disabled={statusLoading} className="text-xs text-neutral-500 hover:text-white transition-colors flex items-center gap-1">
                <RefreshCw className={`h-3 w-3 ${statusLoading ? 'animate-spin' : ''}`} /> Atualizar
              </button>
              {currentAlert && (
                <button onClick={clearAlert} className="text-xs text-red-400 hover:text-red-300 transition-colors flex items-center gap-1">
                  <Trash2 className="h-3 w-3" /> Limpar
                </button>
              )}
            </div>
          </div>
          {currentAlert ? (
            <div className={`rounded-lg border p-3 ${
              currentAlert.nivel === 'EMERGENCIA' ? 'bg-red-950/30 border-red-800' :
              currentAlert.nivel === 'ALERTA_CONFIRMADO' ? 'bg-orange-950/30 border-orange-800' :
              'bg-yellow-950/30 border-yellow-800'
            }`}>
              <div className="flex items-center gap-2 text-sm font-medium mb-2">
                <Flame className={`h-4 w-4 ${currentAlert.nivel === 'EMERGENCIA' ? 'text-red-400' : currentAlert.nivel === 'ALERTA_CONFIRMADO' ? 'text-orange-400' : 'text-yellow-400'}`} />
                <span className={currentAlert.nivel === 'EMERGENCIA' ? 'text-red-300' : currentAlert.nivel === 'ALERTA_CONFIRMADO' ? 'text-orange-300' : 'text-yellow-300'}>
                  {currentAlert.nivel}
                </span>
                <span className="text-xs text-neutral-500">
                  {currentAlert.origem === 'webhook' ? '(webhook)' : '(detector natural)'}
                </span>
              </div>
              <p className="text-xs text-neutral-400 mb-1">
                Nós: {currentAlert.nos_afetados.map((n: any) => n.nome).join(', ')}
              </p>
              {currentAlert.direcao_estimada && (
                <p className="text-xs text-neutral-400 mb-1 flex items-center gap-1">
                  <MapPin className="h-3 w-3" />
                  Foco ≈ {currentAlert.direcao_estimada.lat.toFixed(3)}, {currentAlert.direcao_estimada.lng.toFixed(3)} ±{currentAlert.aproximacaoRaioKm ?? '?'} km
                </p>
              )}
              <p className="text-xs text-neutral-500">
                {new Date(currentAlert.timestamp).toLocaleString('pt-BR')}
              </p>
            </div>
          ) : (
            <div className="bg-neutral-900 border border-neutral-800 rounded-lg p-4 text-center">
              <p className="text-sm text-neutral-500">Nenhum alerta ativo</p>
              <p className="text-xs text-neutral-600 mt-1">O sistema está operando normalmente</p>
            </div>
          )}
        </section>

        {/* ── Cenários de teste rápido ──────────────────────────────────── */}
        <section className="space-y-3">
          <h2 className="text-sm font-semibold text-neutral-400 uppercase tracking-wider">Teste Rápido</h2>
          <div className="grid grid-cols-3 gap-2">
            <button onClick={() => fillScenario('suspeita')}
              className="px-3 py-2 rounded-lg border border-neutral-700 bg-neutral-900 text-xs text-neutral-300 hover:bg-neutral-800 hover:border-yellow-500 transition-all">
              🔍 Suspeita (leve)
            </button>
            <button onClick={() => fillScenario('confirmado')}
              className="px-3 py-2 rounded-lg border border-neutral-700 bg-neutral-900 text-xs text-neutral-300 hover:bg-neutral-800 hover:border-orange-500 transition-all">
              ⚠️ Confirmado (médio)
            </button>
            <button onClick={() => fillScenario('emergencia')}
              className="px-3 py-2 rounded-lg border border-neutral-700 bg-neutral-900 text-xs text-neutral-300 hover:bg-neutral-800 hover:border-red-500 transition-all">
              🚨 Emergência (forte)
            </button>
          </div>
        </section>

        {/* ── Nível do alerta ───────────────────────────────────────────── */}
        <section className="space-y-3">
          <h2 className="text-sm font-semibold text-neutral-400 uppercase tracking-wider">Nível do Alerta</h2>
          <div className="grid grid-cols-3 gap-2">
            {(['SUSPEITA_LOCAL', 'ALERTA_CONFIRMADO', 'EMERGENCIA'] as const).map(n => (
              <button key={n}
                onClick={() => setNivel(n)}
                className={`flex items-center justify-center gap-2 px-3 py-3 rounded-lg border text-sm font-medium transition-all ${
                  nivel === n
                    ? 'bg-neutral-800 border-emerald-500 text-white ring-1 ring-emerald-500'
                    : 'bg-neutral-900 border-neutral-700 text-neutral-400 hover:border-neutral-500'
                }`}
              >
                {n === 'EMERGENCIA' ? <Flame className="h-4 w-4" />
                  : n === 'ALERTA_CONFIRMADO' ? <AlertTriangle className="h-4 w-4" />
                  : <AlertCircle className="h-4 w-4" />}
                <span className="text-xs">{n === 'SUSPEITA_LOCAL' ? 'Suspeita' : n === 'ALERTA_CONFIRMADO' ? 'Confirmado' : 'Emergência'}</span>
              </button>
            ))}
          </div>
        </section>

        {/* ── Nó afetado ──────────────────────────────────────────────── */}
        <section className="space-y-3">
          <h2 className="text-sm font-semibold text-neutral-400 uppercase tracking-wider">Nó Afetado</h2>
          <div className="bg-neutral-900 border border-neutral-800 rounded-lg px-3 py-2 text-sm text-neutral-300">
            station_center — Estação Central / Manhuaçu
          </div>
        </section>

        {/* ── Parâmetros do sensor ──────────────────────────────────────── */}
        <section className="space-y-3">
          <h2 className="text-sm font-semibold text-neutral-400 uppercase tracking-wider">Parâmetros</h2>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="text-xs text-neutral-500 block mb-1">CO acima (%)</label>
              <input type="number" value={deltaCo2} onChange={e => setDeltaCo2(e.target.value)}
                className="w-full bg-neutral-900 border border-neutral-700 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" />
            </div>
            <div>
              <label className="text-xs text-neutral-500 block mb-1">PM2.5 acima (%)</label>
              <input type="number" value={deltaPm25} onChange={e => setDeltaPm25(e.target.value)}
                className="w-full bg-neutral-900 border border-neutral-700 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" />
            </div>
            <div>
              <label className="text-xs text-neutral-500 block mb-1">Subida (µg/m³/min)</label>
              <input type="number" step="0.1" value={velSubida} onChange={e => setVelSubida(e.target.value)}
                className="w-full bg-neutral-900 border border-neutral-700 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" />
            </div>
          </div>
        </section>

        {/* ── Localização do foco ───────────────────────────────────────── */}
        <section className="space-y-3">
          <label className="flex items-center gap-2 text-sm font-semibold text-neutral-400 uppercase tracking-wider cursor-pointer">
            <input type="checkbox" checked={useFireLoc} onChange={() => setUseFireLoc(!useFireLoc)} className="accent-emerald-500" />
            Localização Estimada do Foco
          </label>
          {useFireLoc && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-neutral-500 block mb-1">Latitude</label>
                <input type="number" step="0.0001" value={fireLat} onChange={e => setFireLat(e.target.value)}
                  className="w-full bg-neutral-900 border border-neutral-700 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" />
              </div>
              <div>
                <label className="text-xs text-neutral-500 block mb-1">Longitude</label>
                <input type="number" step="0.0001" value={fireLng} onChange={e => setFireLng(e.target.value)}
                  className="w-full bg-neutral-900 border border-neutral-700 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" />
              </div>
            </div>
          )}
        </section>

        {/* ── Botão disparar ────────────────────────────────────────────── */}
        <button onClick={sendAlert} disabled={sending || selectedNodes.length === 0}
          className={`w-full flex items-center justify-center gap-2 py-3 rounded-lg text-sm font-semibold transition-all ${
            sending ? 'bg-neutral-800 text-neutral-500 cursor-wait'
            : 'bg-emerald-600 hover:bg-emerald-700 text-white'
          }`}
        >
          {sending ? 'Enviando...' : <><Send className="h-4 w-4" /> Disparar Alerta</>}
        </button>

        {/* ── Resultado ─────────────────────────────────────────────────── */}
        {result && (
          <div className={`rounded-lg border p-4 text-sm ${
            result.status === 'sucesso'
              ? 'bg-emerald-950/30 border-emerald-800 text-emerald-300'
              : 'bg-red-950/30 border-red-800 text-red-300'
          }`}>
            <p className="font-medium mb-1">{result.status === 'sucesso' ? '✓ Alerta enviado' : '✗ Erro'}</p>
            <p className="text-xs opacity-80">{result.message}</p>
          </div>
        )}

        {/* ── Histórico ─────────────────────────────────────────────────── */}
        {history.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-sm font-semibold text-neutral-400 uppercase tracking-wider">Histórico de Alertas</h2>
            <div className="space-y-1">
              {history.map((h, i) => (
                <div key={i} className="flex items-center gap-3 bg-neutral-900 border border-neutral-800 rounded-lg px-3 py-2 text-xs text-neutral-400">
                  <span className={`font-medium ${
                    h.nivel === 'EMERGENCIA' ? 'text-red-400' :
                    h.nivel === 'ALERTA_CONFIRMADO' ? 'text-orange-400' :
                    'text-yellow-400'
                  }`}>{h.nivel}</span>
                  <span className="flex-1 truncate">{h.nomes}</span>
                  <span className="text-neutral-600 flex-shrink-0">{h.timestamp}</span>
                </div>
              ))}
            </div>
          </section>
        )}

        <p className="text-xs text-neutral-600 text-center pb-8">
          Painel de testes — use apenas para desenvolvimento
        </p>

      </main>
    </div>
  )
}
