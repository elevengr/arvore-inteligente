# Dashboard — Frontend

Painel de monitoramento ambiental em tempo real com previsões IA, alertas de incêndio, mapa com focos INPE e painel admin para testes.

## Stack

- **Framework:** Next.js 16 (App Router)
- **UI:** shadcn/ui + Tailwind CSS v4
- **Gráficos:** Recharts
- **Mapa:** Leaflet (marcadores de nó, focos INPE)
- **Tema:** dark mode via `next-themes`
- **Deploy:** Vercel (frontend), Render (backend)
- **Idioma:** Português brasileiro

## Comandos

| Ação | Comando |
|---|---|---|
| Dev server | `npm run dev` |
| Build | `npm run build` |
| Lint | `npm run lint` |
| Testes | `npm test` (14 testes do painel admin) |

## Estrutura

```
app/
├── page.tsx            # Dashboard + banner de alerta 🔥
├── map/page.tsx        # Mapa Leaflet com marcadores e focos INPE
├── admin/page.tsx      # Painel admin (login, testes, status)
└── layout.tsx          # Layout global + Toaster
components/
├── ui/                 # Componentes shadcn/ui
├── log-terminal.tsx    # Terminal de logs colapsável (sessionStorage)
├── sensors-grid.tsx    # Cards de sensores (CO, Temperatura, Umidade)
├── history-chart.tsx   # Gráfico de histórico (Recharts)
├── predictions-card.tsx # Previsões IA
├── prediction-error-chart.tsx # Erro das previsões vs. leituras reais
└── dashboard-header.tsx # Header com navegação, status e seletor de nó
```

## Páginas

### `/` — Dashboard principal

- Seletor de nó sensor (único nó `station_center`)
- Cards com leituras atuais (CO, Temperatura, Umidade)
- Previsões LSTM (CO, Temperatura, Umidade)
- Gráfico de erro das previsões vs. leituras reais (PredictionErrorChart com abas)
- Gráfico de histórico 24h (Recharts, 3 mini-charts)
- Terminal de logs colapsável (persiste em `sessionStorage`)
- **Banner de alerta 🔥** — quando `GET /api/sensors/wildfire` retorna alerta, exibe nível e nós afetados
- Polling a cada 20s + notificação desktop (`new Notification`)

### `/map` — Mapa de alertas

- Marcadores Leaflet para o nó sensor com status (colorido por nível de alerta)
- **Focos INPE** como `circleMarker` laranja
- Popup no marcador do nó com link "Ver dados" → `/?nodeId=X`
- Legenda dos níveis de alerta

### `/admin` — Painel administrativo

- **Login** com senha configurável via `NEXT_PUBLIC_ADMIN_PASSWORD` (padrão: `admin123`)
- **Status vivo** do alerta atual com auto-refresh
- **Envio manual de alerta** — seleciona nível, intensidade do sinal
- **Testes rápidos** — 3 cenários pré-definidos (suspeita/confirmado/emergencia) usando mesmo nó com deltas diferentes
- **Limpar alerta** — chama `POST /api/webhook/clear`
- **Histórico local** dos últimos 10 disparos

## Proxy

Requisições `/api/*` são redirecionadas pelo `next.config.mjs`:

| Ambiente | Backend alvo |
|---|---|
| Desenvolvimento | `http://localhost:4000` (via `.env` `BASE_URL`) |
| Produção | `https://eco-tree.onrender.com` (via `NEXT_PUBLIC_API_BASE_URL` na Vercel) |

## Variáveis de ambiente

| Variável | Uso |
|---|---|
| `BASE_URL` | URL do backend em dev (`.env`) |
| `NEXT_PUBLIC_API_BASE_URL` | URL do backend em produção (Vercel) |
| `NEXT_PUBLIC_ADMIN_PASSWORD` | Senha do painel admin (`/admin`) — padrão: `admin123` |

## Peculiaridades

- `ignoreBuildErrors: true` no `next.config.mjs`
- TypeScript 5.7.3 (não 6.x como o backend)
- ESLint não configurado — `npm run lint` falha
- Logger persiste logs na `sessionStorage` (desaparecem ao fechar a aba)
- Todas as requisições usam caminhos relativos (`/api/...`) — passam pelo proxy do Next.js
- Dashboard mostra "CO" (não "CO₂") — sensor MQ-7 mede monóxido de carbono
- Pressão atmosférica removida do modelo e do dashboard (modelo LSTM prediz 3 parâmetros)
- Testes com Vitest + jsdom + @testing-library/react — 14 testes no painel admin (`app/admin/__tests__/admin.test.tsx`)
- `toggleNode` no admin é dead code (nó único) — mantido para expansão futura
- Leaflet CSS importado globalmente no layout (~10KB extra em páginas não-mapa)
