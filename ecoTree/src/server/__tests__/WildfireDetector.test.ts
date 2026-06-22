import { describe, it, expect, vi, beforeEach } from 'vitest'
import { WildfireDetector } from '../api/utils/WildfireDetector'
import type { SensorReading } from '../api/typesAndInterfaces'

const detector = new WildfireDetector()

function makeReading(overrides: Partial<SensorReading> = {}): SensorReading {
  return {
    nodeId: 'test-node',
    name: 'Test Node',
    lat: -20.2574,
    lng: -42.0339,
    co: 0,
    temperature: 0,
    humidity: 0,
    windSpeed: 15,
    windDirection: 270,
    timestamp: new Date(),
    ...overrides,
  } as SensorReading
}

function makeFireProbs(probs: Record<string, number>): Map<string, number> {
  return new Map(Object.entries(probs))
}

describe('WildfireDetector', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  describe('analisar', () => {
    it('deve retornar null quando fire probability está abaixo do limiar', async () => {
      const result = await detector.analisar([makeReading()], makeFireProbs({ 'test-node': 0.1 }))
      expect(result).toBeNull()
    })

    it('deve retornar null quando não há fire probability para o nó', async () => {
      const result = await detector.analisar([makeReading()], makeFireProbs({}))
      expect(result).toBeNull()
    })

    it('deve detectar assinatura quando fire probability está acima do limiar', async () => {
      const result = await detector.analisar([makeReading()], makeFireProbs({ 'test-node': 0.9 }))
      expect(result).not.toBeNull()
      expect(result!.nivel).toBe('SUSPEITA_LOCAL')
      expect(result!.nos_afetados).toHaveLength(1)
      expect(result!.nos_afetados[0].nodeId).toBe('test-node')
      expect(result!.nos_afetados[0].fireProbability).toBeGreaterThan(0.5)
    })

    it('deve retornar EMERGENCIA com 3+ nós afetados', async () => {
      const readings = [
        makeReading({ nodeId: 'a' }),
        makeReading({ nodeId: 'b' }),
        makeReading({ nodeId: 'c' }),
      ]
      const probs = makeFireProbs({ a: 0.9, b: 0.9, c: 0.9 })

      const axios = await import('axios')
      vi.spyOn(axios.default, 'get').mockRejectedValue(new Error('INPE offline'))

      const result = await detector.analisar(readings, probs)
      expect(result).not.toBeNull()
      expect(result!.nivel).toBe('EMERGENCIA')
      expect(result!.nos_afetados).toHaveLength(3)
    })

    it('deve incluir recomendações no alerta', async () => {
      const result = await detector.analisar([makeReading()], makeFireProbs({ 'test-node': 0.9 }))
      expect(result).not.toBeNull()
      expect(result!.recomendacoes.length).toBeGreaterThan(0)
      expect(result!.recomendacoes[0]).toContain('Monitorar')
    })

    it('deve definir direcao_estimada como null (sistema removido)', async () => {
      const result = await detector.analisar([makeReading()], makeFireProbs({ 'test-node': 0.9 }))
      expect(result).not.toBeNull()
      expect(result!.direcao_estimada).toBeNull()
    })

    it('deve rebaixar EMERGENCIA quando nós estão muito distantes (>15 km)', async () => {
      const axios = await import('axios')
      vi.spyOn(axios.default, 'get').mockRejectedValue(new Error('INPE offline'))

      const readings = [
        makeReading({ nodeId: 'a', lat: -20.2574, lng: -42.0339 }),
        makeReading({ nodeId: 'b', lat: -20.4340, lng: -42.1039 }),
        makeReading({ nodeId: 'c', lat: -20.2870, lng: -42.3420 }),
      ]
      const probs = makeFireProbs({ a: 0.9, b: 0.9, c: 0.9 })

      const result = await detector.analisar(readings, probs)
      expect(result).not.toBeNull()
      expect(result!.nivel).not.toBe('EMERGENCIA')
      expect(result!.direcao_estimada).toBeNull()
    })

    it('deve marcar apenas nós com fire probability acima do limiar', async () => {
      const readings = [
        makeReading({ nodeId: 'a' }),     // fire prob alta
        makeReading({ nodeId: 'b' }),     // fire prob baixa
        makeReading({ nodeId: 'c' }),     // fire prob baixa
      ]
      const probs = makeFireProbs({ a: 0.9, b: 0.1, c: 0.3 })

      const result = await detector.analisar(readings, probs)
      expect(result).not.toBeNull()
      expect(result!.nos_afetados).toHaveLength(1)
      expect(result!.nos_afetados[0].nodeId).toBe('a')
    })

    it('deve definir timestamp no formato ISO', async () => {
      const result = await detector.analisar([makeReading()], makeFireProbs({ 'test-node': 0.9 }))
      expect(result).not.toBeNull()
      expect(result!.timestamp).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/)
    })
  })
})
