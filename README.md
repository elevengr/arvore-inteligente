# Árvore Inteligente

**Português** | [English](README.en.md)

Sistema de monitoramento ambiental com sensores IoT, previsões por modelo LSTM (TensorFlow.js) e detecção de risco de incêndio florestal. O repositório é um monorepo com o backend de coleta/inferência (`ecoTree`) e o dashboard web (`dashboard`).

## Visão geral

- **Coleta e armazenamento:** leituras de sensores (CO, temperatura e umidade) são persistidas no InfluxDB.
- **Previsão:** um modelo LSTM prevê CO, temperatura e umidade a partir de uma janela de leituras.
- **Detecção de incêndio:** compara o CO real com a previsão e cruza com focos do INPE (WMS TerraBrasilis) para classificar o nível de alerta.
- **Visualização:** dashboard em Next.js com histórico, previsões, mapa, alertas e painel administrativo.

## Estrutura do repositório

```text
.
├── ecoTree/      # Backend (API Express, InfluxDB, ML, Arduino/seed)
└── dashboard/    # Frontend (Next.js, shadcn/ui, Recharts, Leaflet)
```

Documentação detalhada de cada parte:
- [`ecoTree/README.md`](ecoTree/README.md)
- [`dashboard/README.md`](dashboard/README.md)

## Tecnologias

### Backend (`ecoTree`)
- Node.js + TypeScript (executado com `tsx`)
- Express 5
- InfluxDB (`@influxdata/influxdb-client`)
- TensorFlow.js (LSTM)
- SerialPort (leitura do Arduino)
- Open-Meteo (dados para treino/coleta) e INPE/TerraBrasilis WMS (focos de incêndio)

### Frontend (`dashboard`)
- Next.js 16 (App Router) + React 19
- Tailwind CSS v4 + shadcn/ui
- Recharts, Leaflet, next-themes, sonner

## Pré-requisitos

- Node.js >= 20
- InfluxDB acessível (credenciais configuradas no backend)
- Arduino com firmware em `ecoTree/src/server/arduino/code/code.ino` (opcional; o sistema também roda sem leitura serial)

## Como executar

### 1. Backend (`ecoTree`)

```bash
cd ecoTree
npm install
```

Crie um arquivo `.env` em `ecoTree/` com as credenciais do InfluxDB (e demais variáveis usadas pelo projeto):

```env
INFLUX_URL=...
INFLUX_TOKEN=...
INFLUX_ORG=...
INFLUX_BUCKET=...
```

Fluxo recomendado:

```bash
npm run collect    # gera dados_treino.json (Open-Meteo)
npm run training   # treina e salva o modelo em src/server/core/model/
npm start          # sobe API + injeção contínua de dados (seed)
```

Comandos úteis:

```bash
npm test           # testes (Vitest)
npm run seed       # apenas injeção contínua de dados
npm run teste-arduino # testa leitura serial do Arduino
npx tsc --noEmit   # checagem de tipos
```

### 2. Frontend (`dashboard`)

```bash
cd dashboard
npm install
npm run dev
```

Build de produção:

```bash
npm run build
npm run start
```

O dashboard usa proxy de `/api/*` para o backend (configurado em `dashboard/next.config.mjs`).

## Variáveis de ambiente

### Backend (`ecoTree/.env`)
| Variável | Descrição |
|---|---|
| `INFLUX_URL` | URL do InfluxDB |
| `INFLUX_TOKEN` | Token de acesso do InfluxDB |
| `INFLUX_ORG` | Organização do InfluxDB |
| `INFLUX_BUCKET` | Bucket do InfluxDB |

### Frontend (`dashboard`)
| Variável | Uso |
|---|---|
| `BASE_URL` | URL do backend em desenvolvimento (ex.: `http://localhost:4000`) |
| `NEXT_PUBLIC_API_BASE_URL` | URL do backend em produção |
| `NEXT_PUBLIC_ADMIN_PASSWORD` | Senha do painel `/admin` (padrão: `admin123`) |

## API (principais endpoints)

Base: `http://localhost:4000`

| Método | Rota | Descrição |
|---|---|---|
| GET | `/api/sensors/nodes` | Lista nós sensores |
| GET | `/api/sensors/latest` | Última leitura por nó |
| GET | `/api/sensors/history` | Histórico de leituras |
| GET | `/api/sensors/node/:id/latest` | Última leitura de um nó |
| GET | `/api/sensors/node/:id/history` | Histórico de um nó |
| GET | `/api/sensors/wildfire` | Estado/alerta de incêndio |
| GET | `/api/sensors/prediction-error?hours=24` | Erro da previsão vs. leitura real |
| GET | `/api/prediction/latest` | Últimas previsões |
| GET | `/api/prediction/node/:id/latest` | Previsão de um nó |
| POST | `/api/webhook/wildfire` | Dispara alerta manual (teste/simulação) |
| POST | `/api/webhook/clear` | Limpa alerta ativo |

## Detecção de incêndio

1. O serviço calcula uma assinatura de risco quando o CO real supera o CO previsto pelo LSTM (com fator de desvio configurado no backend).
2. A coerência geográfica entre nós afetados é considerada para evitar escalar para emergência em eventos distantes.
3. O detector consulta focos do INPE (WMS TerraBrasilis) para confirmação por satélite; há fallback silencioso quando o serviço externo está indisponível.
4. Os níveis de alerta evoluem de `SUSPEITA_LOCAL` para `ALERTA_CONFIRMADO` e `EMERGENCIA`, conforme as evidências.

O endpoint de webhook permite injetar/limpar alertas manualmente para testes do dashboard.

## Testes

- Backend: `cd ecoTree && npm test` (Vitest)
- Frontend: `cd dashboard && npm test` (Vitest + Testing Library)

## Observações

- O sensor MQ-7 mede **CO (monóxido de carbono)**; o dashboard exibe a grandeza como CO.
- O modelo LSTM atual prevê 3 variáveis: `co`, `temperature` e `humidity`.
- O projeto foi desenvolvido com foco em um nó (`station_center`), mas a estrutura da API suporta expansão para múltiplos nós.
- A consulta ao INPE depende de disponibilidade do serviço externo; o backend trata indisponibilidade com fallback.
