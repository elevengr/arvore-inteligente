# ecoTree — Backend

Monitoramento ambiental com sensores IoT, previsões via LSTM (TensorFlow.js) e detecção de incêndios florestais por regra de desvio de CO.

## Stack

- **Runtime:** Node.js + TypeScript 6.x (via `tsx`)
- **Framework:** Express 5
- **Banco:** InfluxDB — measurements: `metrics` (leituras), `predictions` (previsões ML)
- **ML:** TensorFlow.js — LSTM para previsão de CO, temperatura e umidade
- **APIs externas:** Open-Meteo (qualidade do ar), INPE/TerraBrasilis WMS (focos de incêndio — fallback silencioso quando offline)
- **Arduino:** Leitura via serial (USB) — CO (sensor MQ-7) + temperatura + umidade (BME280)

## Requisitos

- Node.js ≥ 20
- InfluxDB — credenciais em `.env`
- Arduino com firmware em `src/server/arduino/code/code.ino` (opcional)

## Comandos

| Ação | Comando |
|---|---|
| API + seed (recomendado) | `npm start` |
| API apenas | `npx tsx src/server/api/server.ts` |
| Seed (dados contínuos) | `npm run seed` |
| Coletar dados de treino | `npm run collect` |
| Treinar modelo LSTM | `npm run training` |
| Testes | `npm test` |
| Testes (watch) | `npm run test:watch` |
| Typecheck | `npx tsc --noEmit` |
| Build | `npx tsc` |
| Testar leitura Arduino | `npm run teste-arduino` |

Testes com Vitest — **30 testes** em 2 suites (WildfireDetector: 9, webhookController: 21). `npm test` bem-sucedido.

## Ordem para por em funcionamento

1. `npm run collect` — gera `dados_treino.json` (busca Open-Meteo)
2. `npm run training` — treina e salva o modelo em `src/server/core/model/`
3. `npm start` — sobe API + injeção contínua de dados (c/ Arduino opcional)

## Arquitetura

```
src/
├── server/
│   ├── api/
│   │   ├── controller/       # Handlers HTTP (sensors, prediction, webhook, error)
│   │   ├── service/           # Lógica de negócio (incl. errorService)
│   │   ├── repository/        # Acesso ao InfluxDB (incl. errorRepository)
│   │   ├── routes/            # Definição de rotas
│   │   ├── utils/
│   │   │   ├── Nodes.ts           # Config. do nó station_center
│   │   │   └── WildfireDetector.ts # Detecção de incêndio + INPE
│   │   └── typesAndInterfaces.ts
│   ├── arduino/
│   │   ├── collectData.ts     # Listener serial, expõe getLatestArduinoReading()
│   │   └── code/code.ino      # Firmware Arduino (MQ-7 + BME280)
│   ├── core/
│   │   ├── model.ts              # Arquitetura LSTM
│   │   ├── modelTrained.ts       # Inferência
│   │   ├── training.ts           # Treinamento
│   │   └── colectHistoricalData.ts
│   ├── db/
│   │   ├── seed.ts               # Injeção contínua de dados do Arduino
│   │   └── config.ts             # Conexão InfluxDB
│   └── __tests__/                # Testes Vitest
│       ├── WildfireDetector.test.ts
│       └── webhookController.test.ts
```

## Endpoints

### Sensores e Previsões

| Método | Rota | Descrição |
|---|---|---|
| GET | `/api/sensors/nodes` | Lista nós sensores |
| GET | `/api/sensors/latest` | Última leitura por nó |
| GET | `/api/sensors/history` | Histórico (24h) de todos os nós |
| GET | `/api/sensors/node/:id/latest` | Última leitura de um nó |
| GET | `/api/sensors/node/:id/history` | Histórico de um nó |
| GET | `/api/sensors/wildfire` | Alerta de incêndio multi-node |
| GET | `/api/prediction/latest` | Previsões de todos os nós |
| GET | `/api/prediction/node/:id/latest` | Previsão de um nó |
| GET | `/api/prediction/accuracy` | Acurácia global (não implementado — rota não registrada) |
| GET | `/api/sensors/prediction-error?hours=24` | Erro das previsões vs. leituras reais |

### Webhook (testes manuais)

| Método | Rota | Descrição |
|---|---|---|
| POST | `/api/webhook/wildfire` | Dispara alerta manualmente (simula detecção externa) |
| POST | `/api/webhook/clear` | Limpa alerta ativo |

## Sensores

1 nó `station_center` configurado em `src/server/api/utils/Nodes.ts`.

### Arduino

| ID | Descrição |
|---|---|
| `station_center` | Banco de testes (Manhuaçu centro). Sensor MQ-7 (CO) + BME280 (temp/umidade). Leitura via serial USB. |

## Arduino

- Firmware: `src/server/arduino/code/code.ino`
- Envia dados via serial a 9600 baud no formato pipe: `NODE_ID:station_center|TEMP:23.00|UMID:49.10|MQ7_RAW:20|CO_PPM:9`
- `collectData.ts` faz o parser e expõe `getLatestArduinoReading()`
- `seed.ts` lê a leitura e salva no InfluxDB a cada ciclo

## Detecção de Incêndio

### Fluxo

1. **Assinatura:** CO real > CO previsto LSTM × 1.2 → nó afetado (fator ajustável em `sensorsService.ts:CO_DEVIATION_THRESHOLD`). Se a predição exceder 10× a leitura real, o modelo usa baseline de 10 ppm (guarda para modelo treinado em CO₂ recebendo CO).
2. **Coerência geográfica:** se nós afetados estão a > 15 km entre si, `EMERGENCIA` não é emitido
3. **INPE:** consulta WMS `focos_48h_br_todosats` via TerraBrasilis para validar satélite (fallback silencioso se offline)
4. **Nível:** `SUSPEITA_LOCAL` (nó único) → `ALERTA_CONFIRMADO` (INPE confirma) → `EMERGENCIA` (3+ nós coerentes)

### Resposta do alerta

```json
{
  "nivel": "EMERGENCIA",
  "nos_afetados": [ { "nodeId": "...", "fireProbability": 0.85, ... } ],
  "foco_inpe": [ { "lat": -20.25, "lng": -42.03, ... } ],
  "direcao_estimada": null,
  "aproximacaoRaioKm": 4,
  "timestamp": "2025-01-01T00:00:00.000Z",
  "recomendacoes": ["..."]
}
```

`direcao_estimada` é sempre `null` no detector automático. Apenas o webhook manual pode definir este campo.
`aproximacaoRaioKm` sempre 0 — nunca calculado.

### Webhook

O POST `/api/webhook/wildfire` aceita um payload opcional `direcao_estimada` (apenas metadado manual). Se não enviado, permanece `null`.

## Peculiaridades

- `npx tsc --noEmit` tem ~50 erros pré-existentes em `node_modules/` (`@tensorflow/tfjs` + `@webgpu/types`); zero erros em `src/`
- INPE: API REST `queimadas.dgi.inpe.br` foi descontinuada (migração incompleta para TerraBrasilis) — substituída por WMS GetFeatureInfo `focos_48h_br_todosats` com fallback em grid de pontos
- Modelo LSTM: LSTM(16, dropout 0.2) → Dense(3, linear) — prediz [co, temperature, humidity] a partir de janela de 10 passos com 3 features
- Accuracy endpoint não registrado em router.ts (mencionado no README mas não implementado)
- Dados de treino (Open-Meteo) usam chave `co2` mas contêm CO — Open-Meteo não fornece CO, então o modelo é treinado com o disponível. Nomenclatura `co2` mantida intencionalmente em artefatos de treino
- `SensorReading` inclui `co`, `temperature`, `humidity` (populados das leituras reais)
- `checkWildfire()` elimina double-fetch: dados de sensores são buscados uma única vez por nó
- Respostas da API usam `status: "success"`
