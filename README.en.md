# Árvore Inteligente (Smart Tree)

[Português](README.md) | **English**

An environmental monitoring system with IoT sensors, LSTM-based predictions (TensorFlow.js), and wildfire risk detection. This repository is a monorepo containing the data/ML backend (`ecoTree`) and the web dashboard (`dashboard`).

## Overview

- **Ingestion & storage:** sensor readings (CO, temperature, and humidity) are persisted in InfluxDB.
- **Prediction:** an LSTM model forecasts CO, temperature, and humidity from a sliding window of readings.
- **Wildfire detection:** compares real CO with the LSTM forecast and cross-checks with INPE fire hotspots (TerraBrasilis WMS) to classify alert levels.
- **Visualization:** a Next.js dashboard with history, predictions, map, alerts, and an admin panel.

## Repository structure

```text
.
├── ecoTree/      # Backend (Express API, InfluxDB, ML, Arduino/seed)
└── dashboard/    # Frontend (Next.js, shadcn/ui, Recharts, Leaflet)
```

Detailed docs for each part:
- [`ecoTree/README.md`](ecoTree/README.md)
- [`dashboard/README.md`](dashboard/README.md)

## Tech stack

### Backend (`ecoTree`)
- Node.js + TypeScript (run with `tsx`)
- Express 5
- InfluxDB (`@influxdata/influxdb-client`)
- TensorFlow.js (LSTM)
- SerialPort (Arduino reading)
- Open-Meteo (training/collection data) and INPE/TerraBrasilis WMS (fire hotspots)

### Frontend (`dashboard`)
- Next.js 16 (App Router) + React 19
- Tailwind CSS v4 + shadcn/ui
- Recharts, Leaflet, next-themes, sonner

## Prerequisites

- Node.js >= 20
- A reachable InfluxDB instance (credentials configured in the backend)
- An Arduino with the firmware at `ecoTree/src/server/arduino/code/code.ino` (optional; the system can also run without serial input)

## Getting started

### 1. Backend (`ecoTree`)

```bash
cd ecoTree
npm install
```

Create a `.env` file in `ecoTree/` with your InfluxDB credentials (and any other variables used by the project):

```env
INFLUX_URL=...
INFLUX_TOKEN=...
INFLUX_ORG=...
INFLUX_BUCKET=...
```

Recommended flow:

```bash
npm run collect    # generates dados_treino.json (Open-Meteo)
npm run training   # trains and saves the model to src/server/core/model/
npm start          # starts the API + continuous data injection (seed)
```

Useful commands:

```bash
npm test           # tests (Vitest)
npm run seed       # continuous data injection only
npm run teste-arduino # test Arduino serial reading
npx tsc --noEmit   # type check
```

### 2. Frontend (`dashboard`)

```bash
cd dashboard
npm install
npm run dev
```

Production build:

```bash
npm run build
npm run start
```

The dashboard proxies `/api/*` requests to the backend (configured in `dashboard/next.config.mjs`).

## Environment variables

### Backend (`ecoTree/.env`)
| Variable | Description |
|---|---|
| `INFLUX_URL` | InfluxDB URL |
| `INFLUX_TOKEN` | InfluxDB access token |
| `INFLUX_ORG` | InfluxDB organization |
| `INFLUX_BUCKET` | InfluxDB bucket |

### Frontend (`dashboard`)
| Variable | Purpose |
|---|---|
| `BASE_URL` | Backend URL in development (e.g. `http://localhost:4000`) |
| `NEXT_PUBLIC_API_BASE_URL` | Backend URL in production |
| `NEXT_PUBLIC_ADMIN_PASSWORD` | `/admin` panel password (default: `admin123`) |

## API (main endpoints)

Base: `http://localhost:4000`

| Method | Route | Description |
|---|---|---|
| GET | `/api/sensors/nodes` | List sensor nodes |
| GET | `/api/sensors/latest` | Latest reading per node |
| GET | `/api/sensors/history` | Reading history |
| GET | `/api/sensors/node/:id/latest` | Latest reading for a node |
| GET | `/api/sensors/node/:id/history` | History for a node |
| GET | `/api/sensors/wildfire` | Wildfire alert/state |
| GET | `/api/sensors/prediction-error?hours=24` | Prediction vs. real reading error |
| GET | `/api/prediction/latest` | Latest predictions |
| GET | `/api/prediction/node/:id/latest` | Prediction for a node |
| POST | `/api/webhook/wildfire` | Trigger a manual alert (test/simulation) |
| POST | `/api/webhook/clear` | Clear the active alert |

## Wildfire detection

1. The service computes a risk signature when real CO exceeds the LSTM-predicted CO (with a deviation factor configured in the backend).
2. Geographic coherence across affected nodes is considered to avoid escalating distant events to an emergency.
3. The detector queries INPE fire hotspots (TerraBrasilis WMS) for satellite confirmation; it falls back silently when the external service is unavailable.
4. Alert levels escalate from `SUSPEITA_LOCAL` to `ALERTA_CONFIRMADO` and `EMERGENCIA` based on evidence.

The webhook endpoint allows manually injecting/clearing alerts to test the dashboard.

## Tests

- Backend: `cd ecoTree && npm test` (Vitest)
- Frontend: `cd dashboard && npm test` (Vitest + Testing Library)

## Notes

- The MQ-7 sensor measures **CO (carbon monoxide)**; the dashboard labels the metric as CO.
- The current LSTM model predicts 3 variables: `co`, `temperature`, and `humidity`.
- The project is currently focused on a single node (`station_center`), but the API structure supports multiple nodes.
- INPE queries depend on external service availability; the backend handles outages with a fallback.
