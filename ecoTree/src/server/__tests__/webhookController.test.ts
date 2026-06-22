import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { WebhookController, getLastWebhookAlert, clearWebhookAlert } from '../api/controller/webhookController'
import type { Request, Response } from 'express'

function mockReqRes(body: any, headers: Record<string, string> = {}) {
  const req = { body, headers } as unknown as Request
  let statusCode = 200
  let jsonData: any = null
  const res = {
    status: (code: number) => {
      statusCode = code
      return res
    },
    json: (data: any) => {
      jsonData = data
      return res
    },
  } as unknown as Response

  return { req, res, getStatus: () => statusCode, getJson: () => jsonData }
}

describe('WebhookController', () => {
  let controller: WebhookController

  beforeEach(() => {
    controller = new WebhookController()
    clearWebhookAlert()
    delete process.env.ADMIN_PASSWORD
    delete process.env.NEXT_PUBLIC_ADMIN_PASSWORD
  })

  describe('wildfireWebhook', () => {
    it('deve registrar alerta com campos mínimos', async () => {
      const { req, res, getStatus, getJson } = mockReqRes({
        nivel: 'EMERGENCIA',
        nos_afetados: [{ nodeId: 'a', nome: 'Nó A' }],
      })
      await controller.wildfireWebhook(req, res)
      expect(getStatus()).toBe(200)
      expect(getJson().status).toBe('success')

      const stored = getLastWebhookAlert()!
      expect(stored.nivel).toBe('EMERGENCIA')
      expect(stored.nos_afetados).toHaveLength(1)
      expect(stored.nos_afetados[0].nodeId).toBe('a')
    })

    it('deve armazenar direcao_estimada quando enviada', async () => {
      const { req, res, getStatus } = mockReqRes({
        nivel: 'ALERTA_CONFIRMADO',
        nos_afetados: [{ nodeId: 'a', nome: 'Nó A' }],
        direcao_estimada: { lat: -20.256, lng: -42.034 },
      })
      await controller.wildfireWebhook(req, res)
      expect(getStatus()).toBe(200)

      const stored = getLastWebhookAlert()!
      expect(stored.direcao_estimada).toEqual({ lat: -20.256, lng: -42.034 })
    })

    it('deve definir direcao_estimada como null quando não enviada', async () => {
      const { req, res, getStatus } = mockReqRes({
        nivel: 'SUSPEITA_LOCAL',
        nos_afetados: [{ nodeId: 'a', nome: 'Nó A' }],
      })
      await controller.wildfireWebhook(req, res)
      expect(getStatus()).toBe(200)

      const stored = getLastWebhookAlert()!
      expect(stored.direcao_estimada).toBeNull()
    })

    it('deve retornar 400 quando nivel está ausente', async () => {
      const { req, res, getStatus, getJson } = mockReqRes({
        nos_afetados: [{ nodeId: 'a', nome: 'Nó A' }],
      })
      await controller.wildfireWebhook(req, res)
      expect(getStatus()).toBe(400)
      expect(getJson().status).toBe('error')
    })

    it('deve retornar 400 quando nos_afetados está ausente', async () => {
      const { req, res, getStatus, getJson } = mockReqRes({
        nivel: 'EMERGENCIA',
      })
      await controller.wildfireWebhook(req, res)
      expect(getStatus()).toBe(400)
      expect(getJson().status).toBe('error')
    })

    it('deve armazenar recomendacoes como array vazio se não enviado', async () => {
      const { req, res, getStatus } = mockReqRes({
        nivel: 'EMERGENCIA',
        nos_afetados: [{ nodeId: 'a', nome: 'Nó A' }],
      })
      await controller.wildfireWebhook(req, res)
      expect(getStatus()).toBe(200)

      const stored = getLastWebhookAlert()!
      expect(stored.recomendacoes).toEqual([])
    })

    it('deve definir timestamp', async () => {
      const { req, res, getStatus } = mockReqRes({
        nivel: 'EMERGENCIA',
        nos_afetados: [{ nodeId: 'a', nome: 'Nó A' }],
      })
      await controller.wildfireWebhook(req, res)
      expect(getStatus()).toBe(200)

      const stored = getLastWebhookAlert()!
      expect(stored.timestamp).toBeDefined()
      expect(new Date(stored.timestamp).toISOString()).toBe(stored.timestamp)
    })

    it('deve definir foco_inpe como array vazio', async () => {
      const { req, res, getStatus } = mockReqRes({
        nivel: 'EMERGENCIA',
        nos_afetados: [{ nodeId: 'a', nome: 'Nó A' }],
      })
      await controller.wildfireWebhook(req, res)
      expect(getStatus()).toBe(200)

      const stored = getLastWebhookAlert()!
      expect(stored.foco_inpe).toEqual([])
    })

    it('deve rebaixar EMERGENCIA quando nós muito distantes (direcao fornecida é preservada)', async () => {
      const { req, res, getStatus } = mockReqRes({
        nivel: 'EMERGENCIA',
        nos_afetados: [
          { nodeId: 'a', nome: 'Nó A', lat: -20.2574, lng: -42.0339 },
          { nodeId: 'b', nome: 'Nó B', lat: -20.4340, lng: -42.1039 },
          { nodeId: 'c', nome: 'Nó C', lat: -20.2870, lng: -42.3420 },
        ],
        direcao_estimada: { lat: -20.3, lng: -42.1 },
      })
      await controller.wildfireWebhook(req, res)
      expect(getStatus()).toBe(200)

      const stored = getLastWebhookAlert()!
      expect(stored.nivel).toBe('ALERTA_CONFIRMADO')
      expect(stored.direcao_estimada).toEqual({ lat: -20.3, lng: -42.1 })
    })

    it('deve manter EMERGENCIA quando nós estão próximos', async () => {
      const { req, res, getStatus } = mockReqRes({
        nivel: 'EMERGENCIA',
        nos_afetados: [
          { nodeId: 'a', nome: 'Nó A', lat: -20.2574, lng: -42.0339 },
          { nodeId: 'b', nome: 'Nó B', lat: -20.2625, lng: -42.0279 },
        ],
        direcao_estimada: { lat: -20.27, lng: -42.05 },
      })
      await controller.wildfireWebhook(req, res)
      expect(getStatus()).toBe(200)

      const stored = getLastWebhookAlert()!
      expect(stored.nivel).toBe('EMERGENCIA')
      expect(stored.direcao_estimada).toEqual({ lat: -20.27, lng: -42.05 })
    })

    it('deve substituir alerta anterior', async () => {
      const { req: req1, res: res1 } = mockReqRes({
        nivel: 'SUSPEITA_LOCAL',
        nos_afetados: [{ nodeId: 'a', nome: 'Nó A' }],
      })
      await controller.wildfireWebhook(req1, res1)
      expect(getLastWebhookAlert()!.nivel).toBe('SUSPEITA_LOCAL')

      const { req: req2, res: res2 } = mockReqRes({
        nivel: 'EMERGENCIA',
        nos_afetados: [{ nodeId: 'b', nome: 'Nó B' }],
      })
      await controller.wildfireWebhook(req2, res2)
      expect(getLastWebhookAlert()!.nivel).toBe('EMERGENCIA')
      expect(getLastWebhookAlert()!.nos_afetados[0].nodeId).toBe('b')
    })

    // ── Testes de autorização ───────────────────────────────────────────

    it('deve retornar 401 quando ADMIN_PASSWORD configurado e senha ausente', async () => {
      process.env.ADMIN_PASSWORD = 'secret123'
      const { req, res, getStatus, getJson } = mockReqRes({
        nivel: 'EMERGENCIA',
        nos_afetados: [{ nodeId: 'a', nome: 'Nó A' }],
      })
      await controller.wildfireWebhook(req, res)
      expect(getStatus()).toBe(401)
      expect(getJson().message).toBe('Não autorizado')
    })

    it('deve retornar 401 quando senha no body está errada', async () => {
      process.env.ADMIN_PASSWORD = 'secret123'
      const { req, res, getStatus, getJson } = mockReqRes({
        nivel: 'EMERGENCIA',
        nos_afetados: [{ nodeId: 'a', nome: 'Nó A' }],
        adminPassword: 'senha-errada',
      })
      await controller.wildfireWebhook(req, res)
      expect(getStatus()).toBe(401)
      expect(getJson().message).toBe('Não autorizado')
    })

    it('deve aceitar requisição com adminPassword correto no body', async () => {
      process.env.ADMIN_PASSWORD = 'secret123'
      const { req, res, getStatus } = mockReqRes({
        nivel: 'SUSPEITA_LOCAL',
        nos_afetados: [{ nodeId: 'a', nome: 'Nó A' }],
        adminPassword: 'secret123',
      })
      await controller.wildfireWebhook(req, res)
      expect(getStatus()).toBe(200)
      expect(getLastWebhookAlert()!.nivel).toBe('SUSPEITA_LOCAL')
    })

    it('deve aceitar requisição com x-admin-password correto no header', async () => {
      process.env.ADMIN_PASSWORD = 'secret123'
      const { req, res, getStatus } = mockReqRes(
        { nivel: 'EMERGENCIA', nos_afetados: [{ nodeId: 'a', nome: 'Nó A' }] },
        { 'x-admin-password': 'secret123' },
      )
      await controller.wildfireWebhook(req, res)
      expect(getStatus()).toBe(200)
      expect(getLastWebhookAlert()!.nivel).toBe('EMERGENCIA')
    })

    it('deve aceitar requisição sem auth quando ADMIN_PASSWORD não configurado', async () => {
      delete process.env.ADMIN_PASSWORD
      delete process.env.NEXT_PUBLIC_ADMIN_PASSWORD
      const { req, res, getStatus } = mockReqRes({
        nivel: 'EMERGENCIA',
        nos_afetados: [{ nodeId: 'a', nome: 'Nó A' }],
      })
      await controller.wildfireWebhook(req, res)
      expect(getStatus()).toBe(200)
      expect(getLastWebhookAlert()!.nivel).toBe('EMERGENCIA')
    })

    it('deve aceitar com NEXT_PUBLIC_ADMIN_PASSWORD também', async () => {
      process.env.NEXT_PUBLIC_ADMIN_PASSWORD = 'admin-pub'
      const { req, res, getStatus } = mockReqRes({
        nivel: 'EMERGENCIA',
        nos_afetados: [{ nodeId: 'a', nome: 'Nó A' }],
        adminPassword: 'admin-pub',
      })
      await controller.wildfireWebhook(req, res)
      expect(getStatus()).toBe(200)
    })
  })

  describe('clearAlert', () => {
    it('deve limpar o alerta armazenado', async () => {
      const { req: req1, res: res1 } = mockReqRes({
        nivel: 'EMERGENCIA',
        nos_afetados: [{ nodeId: 'a', nome: 'Nó A' }],
      })
      await controller.wildfireWebhook(req1, res1)
      expect(getLastWebhookAlert()).not.toBeNull()

      const { req: req2, res: res2, getStatus, getJson } = mockReqRes({})
      await controller.clearAlert(req2, res2)
      expect(getStatus()).toBe(200)
      expect(getJson().status).toBe('success')
      expect(getLastWebhookAlert()).toBeNull()
    })

    it('deve retornar 401 no clearAlert quando ADMIN_PASSWORD configurado e senha ausente', async () => {
      process.env.ADMIN_PASSWORD = 'secret123'
      const { req, res, getStatus, getJson } = mockReqRes({})
      await controller.clearAlert(req, res)
      expect(getStatus()).toBe(401)
      expect(getJson().message).toBe('Não autorizado')
    })

    it('deve aceitar clearAlert com senha correta no body', async () => {
      process.env.ADMIN_PASSWORD = 'secret123'

      const { req: reqSet, res: resSet } = mockReqRes({
        nivel: 'EMERGENCIA',
        nos_afetados: [{ nodeId: 'a', nome: 'Nó A' }],
        adminPassword: 'secret123',
      })
      await controller.wildfireWebhook(reqSet, resSet)
      expect(getLastWebhookAlert()).not.toBeNull()

      const { req, res, getStatus, getJson } = mockReqRes({ adminPassword: 'secret123' })
      await controller.clearAlert(req, res)
      expect(getStatus()).toBe(200)
      expect(getJson().status).toBe('success')
      expect(getLastWebhookAlert()).toBeNull()
    })
  })

  describe('getLastWebhookAlert', () => {
    it('deve retornar null quando nenhum alerta foi enviado', () => {
      expect(getLastWebhookAlert()).toBeNull()
    })
  })
})
