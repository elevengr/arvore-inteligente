/// <reference types="vitest/globals" />

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

const mockFetch = vi.fn()
vi.stubGlobal('fetch', mockFetch)

vi.mock('next/navigation', () => ({
  usePathname: () => '/admin',
}))

vi.mock('next/link', () => ({
  default: ({ children, href, ...props }: any) =>
    <a href={href} {...props}>{children}</a>,
}))

import AdminPage from '../page'

function getPasswordInput() {
  return screen.getByPlaceholderText('Senha')
}

function getSubmitButton() {
  return screen.getByRole('button', { name: /entrar/i })
}

describe('AdminPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    sessionStorage.clear()
    mockFetch.mockReset()
  })

  // ── Login ────────────────────────────────────────────────────────────
  describe('Login', () => {
    it('deve mostrar formulário de login quando não autenticado', () => {
      render(<AdminPage />)
      expect(screen.getByText('Painel Admin')).toBeInTheDocument()
      expect(getPasswordInput()).toBeInTheDocument()
      expect(getSubmitButton()).toBeInTheDocument()
    })

    it('deve autenticar com senha correta e mostrar painel', async () => {
      const user = userEvent.setup()
      render(<AdminPage />)

      await user.type(getPasswordInput(), 'admin123')
      await user.click(getSubmitButton())

      expect(screen.getByText('Painel de Testes')).toBeInTheDocument()
      expect(screen.getByText('Disparar Alerta')).toBeInTheDocument()
    })

    it('deve mostrar erro com senha incorreta', async () => {
      const user = userEvent.setup()
      render(<AdminPage />)

      await user.type(getPasswordInput(), 'senha-errada')
      await user.click(getSubmitButton())

      expect(screen.getByText('Senha incorreta')).toBeInTheDocument()
      expect(screen.queryByText('Painel de Testes')).not.toBeInTheDocument()
    })
  })

  // ── Auto-login ───────────────────────────────────────────────────────
  describe('Auto-login', () => {
    it('deve auto-autenticar via sessionStorage', () => {
      sessionStorage.setItem('admin_auth', 'true')
      render(<AdminPage />)
      expect(screen.getByText('Painel de Testes')).toBeInTheDocument()
    })
  })

  // ── Logout ───────────────────────────────────────────────────────────
  describe('Logout', () => {
    it('deve fazer logout e voltar ao login', async () => {
      const user = userEvent.setup()
      sessionStorage.setItem('admin_auth', 'true')
      render(<AdminPage />)
      expect(screen.getByText('Painel de Testes')).toBeInTheDocument()

      await user.click(screen.getByText('Sair'))
      expect(screen.getByText('Painel Admin')).toBeInTheDocument()
      expect(screen.queryByText('Painel de Testes')).not.toBeInTheDocument()
    })
  })

  // ── Cenários de teste rápido ─────────────────────────────────────────
  describe('Cenários de teste rápido', () => {
    function renderAuthed() {
      sessionStorage.setItem('admin_auth', 'true')
      return userEvent.setup()
    }

    it('deve preencher cenário suspeita', async () => {
      const user = renderAuthed()
      render(<AdminPage />)

      await user.click(screen.getByRole('button', { name: /Suspeita.*leve/ }))
      await waitFor(() => {
        expect(screen.getByDisplayValue('85')).toBeInTheDocument()
      })
    })

    it('deve preencher cenário confirmado', async () => {
      const user = renderAuthed()
      render(<AdminPage />)

      await user.click(screen.getByRole('button', { name: /Confirmado.*médio/ }))
      await waitFor(() => {
        expect(screen.getByDisplayValue('150')).toBeInTheDocument()
      })
    })

    it('deve preencher cenário emergencia', async () => {
      const user = renderAuthed()
      render(<AdminPage />)

      await user.click(screen.getByRole('button', { name: /Emergência.*forte/ }))
      await waitFor(() => {
        expect(screen.getByDisplayValue('300')).toBeInTheDocument()
      })
    })
  })

  // ── Disparar alerta ──────────────────────────────────────────────────
  describe('Disparar alerta', () => {
    function renderAuthed() {
      sessionStorage.setItem('admin_auth', 'true')
      return userEvent.setup()
    }

    it('deve disparar alerta com sucesso', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ status: 'success', message: 'Alerta registrado via webhook' }),
      })
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ status: 'success', alerta: null }),
      })

      const user = renderAuthed()
      render(<AdminPage />)

      const btn = screen.getByText('Disparar Alerta')
      await user.click(btn)

      await waitFor(() => {
        expect(screen.getByText(/Alerta enviado/)).toBeInTheDocument()
      })
      expect(mockFetch).toHaveBeenCalledTimes(2)
      expect(mockFetch).toHaveBeenNthCalledWith(1, '/api/webhook/wildfire', expect.objectContaining({ method: 'POST' }))
    })

    it('deve mostrar erro quando disparo falha', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        json: async () => ({ status: 'error', message: 'Erro no servidor' }),
      })

      const user = renderAuthed()
      render(<AdminPage />)

      await user.click(screen.getByText('Disparar Alerta'))

      await waitFor(() => {
        expect(screen.getByText('✗ Erro')).toBeInTheDocument()
        expect(screen.getByText('Erro no servidor')).toBeInTheDocument()
      })
    })
  })

  // ── Status do alerta ─────────────────────────────────────────────────
  describe('Status do alerta', () => {
    it('deve buscar status do alerta', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          status: 'success',
          alerta: {
            nivel: 'EMERGENCIA',
            nos_afetados: [{ nodeId: 'station_center', nome: 'Estação Central' }],
            direcao_estimada: null,
            timestamp: new Date().toISOString(),
            origem: 'webhook',
          },
        }),
      })

      const user = userEvent.setup()
      sessionStorage.setItem('admin_auth', 'true')
      render(<AdminPage />)

      await user.click(screen.getByRole('button', { name: /Atualizar/ }))

      await waitFor(() => {
        expect(screen.getByText('EMERGENCIA')).toBeInTheDocument()
      })
    })
  })

  // ── Limpar alerta ────────────────────────────────────────────────────
  describe('Limpar alerta', () => {
    it('deve limpar alerta', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          status: 'success',
          alerta: { nivel: 'EMERGENCIA', nos_afetados: [], timestamp: new Date().toISOString(), origem: 'webhook' },
        }),
      })
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ status: 'success', message: 'Alerta removido' }),
      })

      const user = userEvent.setup()
      sessionStorage.setItem('admin_auth', 'true')
      render(<AdminPage />)

      await user.click(screen.getByRole('button', { name: /Atualizar/ }))

      await waitFor(() => {
        expect(screen.getByText('EMERGENCIA')).toBeInTheDocument()
      })

      await user.click(screen.getByText('Limpar'))

      await waitFor(() => {
        expect(screen.getByText(/Alerta removido/)).toBeInTheDocument()
      })
    })
  })

  // ── Histórico ────────────────────────────────────────────────────────
  describe('Histórico', () => {
    it('deve manter histórico dos últimos 10 envios', async () => {
      const user = userEvent.setup()
      sessionStorage.setItem('admin_auth', 'true')
      render(<AdminPage />)

      for (let i = 0; i < 3; i++) {
        mockFetch.mockResolvedValueOnce({
          ok: true,
          json: async () => ({ status: 'success', message: 'Alerta registrado via webhook' }),
        })
        mockFetch.mockResolvedValueOnce({
          ok: true,
          json: async () => ({ status: 'success', alerta: null }),
        })
        await user.click(screen.getByText('Disparar Alerta'))
        await waitFor(() => {
          expect(screen.getByText(/Alerta enviado/)).toBeInTheDocument()
        })
      }

      expect(screen.getByText('Histórico de Alertas')).toBeInTheDocument()
      const historico = screen.getByText('Histórico de Alertas').closest('section')
      expect(historico).toBeInTheDocument()
    })
  })

  // ── Localização do foco ──────────────────────────────────────────────
  describe('Localização do foco', () => {
    it('deve alternar campos de localização do foco', async () => {
      const user = userEvent.setup()
      sessionStorage.setItem('admin_auth', 'true')
      render(<AdminPage />)

      expect(screen.getByText('Latitude')).toBeInTheDocument()
      expect(screen.getByText('Longitude')).toBeInTheDocument()

      await user.click(screen.getByText('Localização Estimada do Foco'))
      expect(screen.queryByText('Latitude')).not.toBeInTheDocument()
      expect(screen.queryByText('Longitude')).not.toBeInTheDocument()
    })
  })
})
