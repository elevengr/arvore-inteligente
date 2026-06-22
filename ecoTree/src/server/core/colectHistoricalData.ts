import axios from 'axios';
import fs from 'fs';

const LAT = -20.256367820541733;
const LON = -42.03441984052591;

function fmtDate(d: Date): string {
  return d.toISOString().split('T')[0];
}

interface OpenMeteoHourly {
  time: string[];
  temperature_2m: (number | null)[];
  relative_humidity_2m: (number | null)[];
}

interface AirQualityHourly {
  time: string[];
  carbon_monoxide: (number | null)[];
}

interface TrainingRecord {
  timestamp: string;
  temperature: number;
  humidity: number;
  co2: number;
}

function interpolateMinute(arr: (number | null)[], M: number): number[] {
  const valid = arr.map(v => v ?? 0);
  const result: number[] = [];

  for (let h = 0; h < valid.length; h++) {
    const curr = valid[h];
    const next = h + 1 < valid.length ? valid[h + 1] : curr;
    for (let m = 0; m < M; m++) {
      const alpha = m / M;
      const base = curr + (next - curr) * alpha;
      const noise = (Math.random() - 0.5) * Math.max(Math.abs(base) * 0.02, 0.1);
      result.push(+(base + noise).toFixed(2));
    }
  }

  return result;
}

async function collect() {
  const end = new Date();
  end.setDate(end.getDate() - 1);
  const start = new Date(end);
  start.setDate(start.getDate() - 365);

  const weatherUrl =
    'https://archive-api.open-meteo.com/v1/archive' +
    `?latitude=${LAT}&longitude=${LON}` +
    `&start_date=${fmtDate(start)}&end_date=${fmtDate(end)}` +
    `&hourly=temperature_2m,relative_humidity_2m` +
    `&timezone=America%2FSao_Paulo`;

  const airUrl =
    'https://air-quality-api.open-meteo.com/v1/air-quality' +
    `?latitude=${LAT}&longitude=${LON}` +
    `&start_date=${fmtDate(start)}&end_date=${fmtDate(end)}` +
    `&hourly=carbon_monoxide&timezone=America%2FSao_Paulo`;

  console.log(`[Coleta] Open-Meteo: ${fmtDate(start)} → ${fmtDate(end)}`);

  const [weatherRes, airRes] = await Promise.all([
    axios.get<{ hourly: OpenMeteoHourly }>(weatherUrl),
    axios.get<{ hourly: AirQualityHourly }>(airUrl),
  ]);

  const { hourly } = weatherRes.data;
  const airHourly = airRes.data.hourly;

  if (!hourly?.time?.length) {
    throw new Error('Nenhum dado retornado pela Open-Meteo');
  }

  console.log(`[Coleta] ${hourly.time.length} horas de clima + ${airHourly.time.length} de qualidade do ar`);

  const M = 60;
  const temps = interpolateMinute(hourly.temperature_2m, M);
  const humids = interpolateMinute(hourly.relative_humidity_2m, M);
  const coValues = interpolateMinute(airHourly.carbon_monoxide, M);

  const records: TrainingRecord[] = [];
  const baseTime = start.getTime();

  for (let i = 0; i < temps.length; i++) {
    const ts = new Date(baseTime + i * 60_000);

    records.push({
      timestamp: ts.toISOString(),
      temperature: temps[i],
      humidity: humids[i],
      co2: coValues[i],
    });
  }

  fs.writeFileSync('dados_treino.json', JSON.stringify(records, null, 2));
  console.log(`[Coleta] OK — ${records.length} registros em dados_treino.json`);
}

collect().catch(err => {
  console.error('[Coleta] Erro:', err.message);
  process.exit(1);
});
