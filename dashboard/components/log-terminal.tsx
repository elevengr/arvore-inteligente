'use client'

import { useEffect, useRef, useState } from 'react'
import { Terminal, Trash2 } from 'lucide-react'

export type LogLevel = 'info' | 'success' | 'warn' | 'error'

export interface LogEntry { timestamp: string; level: LogLevel; message: string }

const LOG_KEY = 'dashboard_logs'
const MAX_LOGS = 200

function saveLogs(logs: LogEntry[]) {
  try { sessionStorage.setItem(LOG_KEY, JSON.stringify(logs.slice(-MAX_LOGS))) } catch {}
}

let globalPush: ((entry: LogEntry) => void) | null = null

export function pushLog(level: LogLevel, message: string) {
  const entry: LogEntry = { timestamp: new Date().toISOString(), level, message }
  if (globalPush) globalPush(entry)
}

const levelColor: Record<LogLevel, string> = {
  info: 'text-neutral-300', success: 'text-emerald-400', warn: 'text-yellow-400', error: 'text-red-400',
}

function formatTime(iso: string) {
  const d = new Date(iso)
  return d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
}

export function LogTerminal() {
  const [logs, setLogs] = useState<LogEntry[]>([])
  const [hydrated, setHydrated] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const endRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(LOG_KEY)
      if (raw) setLogs(JSON.parse(raw))
    } catch {}
    setHydrated(true)
  }, [])

  useEffect(() => {
    globalPush = (entry: LogEntry) => {
      setLogs(prev => { const next = [...prev, entry]; saveLogs(next); return next })
    }
    return () => { globalPush = null }
  }, [])

  useEffect(() => {
    if (expanded) endRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [logs, expanded])

  return (
    <div className="bg-neutral-900">
      <div className="flex items-center justify-between px-3 py-1.5 cursor-pointer hover:bg-neutral-800/50 transition-colors"
        onClick={() => setExpanded(!expanded)}
      >
        <div className="flex items-center gap-1.5">
          <Terminal className="h-3 w-3 text-neutral-500" />
          <span className="text-[10px] text-neutral-400 font-medium">Logs</span>
          <span className="text-[9px] text-neutral-600">({hydrated ? logs.length : 0})</span>
        </div>
        <button onClick={e => { e.stopPropagation(); setLogs([]); sessionStorage.removeItem(LOG_KEY) }}
          className="text-neutral-600 hover:text-red-400 transition-colors p-0.5"
        >
          <Trash2 className="h-3 w-3" />
        </button>
      </div>
      {expanded && (
        <div className="h-32 overflow-y-auto p-2 font-mono text-[10px] leading-snug bg-[#0a0a0a] border-t border-neutral-800">
          {!hydrated && <span className="text-neutral-600 italic">Carregando...</span>}
          {hydrated && logs.length === 0 && <span className="text-neutral-600 italic">Vazio.</span>}
          {logs.map((log, i) => (
            <div key={i} className={levelColor[log.level]}>
              <span className="text-neutral-700">[{formatTime(log.timestamp)}]</span> {log.message}
            </div>
          ))}
          <div ref={endRef} />
        </div>
      )}
    </div>
  )
}
