import axios from 'axios';
import {
  SensorReading,
  INPEFocus,
  AffectedNode,
  WildfireAlert,
  AlertLevel,
} from '../typesAndInterfaces';
import { MUNICIPIO_CENTER } from '../utils/Nodes';

const FIRE_PROBABILITY_THRESHOLD = 0.5;

/** Raio de busca de focos no INPE (km) */
const INPE_RADIUS_KM = 200;

/** Número de nós simultâneos para elevar para EMERGENCIA */
const EMERGENCY_NODE_COUNT = 3;

/** Distância máxima entre nós para considerar mesmo foco (km) */
const MAX_NODE_DISTANCE_KM = 15;

// ─── Utilitários geográficos ──────────────────────────────────────────────────

/** Distância em km entre dois pontos (fórmula de Haversine) */
function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/** 
 * Ângulo em graus de (lat1,lng1) → (lat2,lng2)
 * 0 = Norte, 90 = Leste, 180 = Sul, 270 = Oeste
 */
function bearingDeg(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const y = Math.sin(dLng) * Math.cos((lat2 * Math.PI) / 180);
  const x =
    Math.cos((lat1 * Math.PI) / 180) * Math.sin((lat2 * Math.PI) / 180) -
    Math.sin((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.cos(dLng);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

/**
 * Distância máxima em km entre qualquer par de nós.
 * Retorna 0 se houver 0 ou 1 nó.
 */
export function maxPairwiseDistanceKm(nodes: { lat: number; lng: number }[]): number {
  if (nodes.length < 2) return 0;
  let maxDist = 0;
  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      const dist = haversineKm(nodes[i].lat, nodes[i].lng, nodes[j].lat, nodes[j].lng);
      if (isFinite(dist) && dist > maxDist) maxDist = dist;
    }
  }
  return maxDist;
}

// ─── Integração INPE ──────────────────────────────────────────────────────────

/**
 * Consulta a API pública do INPE BDQueimadas buscando focos ativos
 * nas últimas 48h em raio de INPE_RADIUS_KM km do município.
 * Retorna array vazio em caso de falha (não bloqueia o alerta local).
 */
async function fetchINPEFoci(
  centerLat: number,
  centerLng: number
): Promise<INPEFocus[]> {
  try {
    const url = 'https://terrabrasilis.dpi.inpe.br/geoserver/queimadas/wms';
    const bbox = `${centerLng - 2},${centerLat - 2},${centerLng + 2},${centerLat + 2}`;
    const response = await axios.get(url, {
      params: {
        service: 'WMS',
        version: '1.3.0',
        request: 'GetFeatureInfo',
        layers: 'focos_48h_br_todosats',
        bbox,
        width: 401,
        height: 401,
        x: 200,
        y: 200,
        query_layers: 'focos_48h_br_todosats',
        info_format: 'application/json',
        feature_count: 200,
      },
      timeout: 10000,
    });

    const data = response.data;

    const features = data?.features ?? [];

    if (features.length === 0) {
      return await fetchINPEFociGrid(centerLat, centerLng);
    }

    const hoje = new Date();
    const dataFim = hoje.toISOString().split('T')[0];

    return features.map((f: any) => {
      const coords = f.geometry?.coordinates ?? [0, 0];
      const props = f.properties ?? {};
      const lat = coords[1] ?? 0;
      const lng = coords[0] ?? 0;
      return {
        id: props.id ?? String(Math.random()),
        lat: parseFloat(lat.toFixed(5)),
        lng: parseFloat(lng.toFixed(5)),
        dataHora: props.data_hora_gmt ?? props.dataHora ?? dataFim,
        municipio: props.municipio ?? props.nome_municipio ?? 'Desconhecido',
        estado: props.estado ?? props.nome_estado ?? 'MG',
        distanciaKm: parseFloat(haversineKm(centerLat, centerLng, lat, lng).toFixed(1)),
        anguloGraus: parseFloat(bearingDeg(centerLat, centerLng, lat, lng).toFixed(1)),
      } as INPEFocus;
    });
  } catch (err: any) {
    console.warn('[WildfireDetector] Aviso: WMS INPE falhou —', err.message);
    try {
      return await fetchINPEFociLegacy(centerLat, centerLng);
    } catch {
      return [];
    }
  }
}

/** Grid de pontos para consulta WMS quando o ponto central retorna vazio */
async function fetchINPEFociGrid(
  centerLat: number,
  centerLng: number
): Promise<INPEFocus[]> {
  const offsets = [
    [0, 0],
    [-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5],
    [-1, 0], [1, 0], [0, -1], [0, 1],
  ];
  const foci: INPEFocus[] = [];
  const seen = new Set<string>();

  for (const [dLat, dLng] of offsets) {
    try {
      const url = 'https://terrabrasilis.dpi.inpe.br/geoserver/queimadas/wms';
      const ptLat = centerLat + dLat;
      const ptLng = centerLng + dLng;
      const bbox = `${ptLng - 0.5},${ptLat - 0.5},${ptLng + 0.5},${ptLat + 0.5}`;
      const res = await axios.get(url, {
        params: {
          service: 'WMS', version: '1.3.0', request: 'GetFeatureInfo',
          layers: 'focos_48h_br_todosats', bbox, width: 101, height: 101, x: 50, y: 50,
          query_layers: 'focos_48h_br_todosats', info_format: 'application/json',
          feature_count: 50,
        },
        timeout: 5000,
      });
      const features = res.data?.features ?? [];
      if (features.length === 0) continue;

      const hoje = new Date();
      const dataFim = hoje.toISOString().split('T')[0];

      for (const f of features) {
        const coords = f.geometry?.coordinates ?? [0, 0];
        const props = f.properties ?? {};
        const key = `${coords[1]?.toFixed(4)},${coords[0]?.toFixed(4)}`;
        if (seen.has(key)) continue;
        seen.add(key);
        foci.push({
          id: props.id ?? String(Math.random()),
          lat: parseFloat((coords[1] ?? 0).toFixed(5)),
          lng: parseFloat((coords[0] ?? 0).toFixed(5)),
          dataHora: props.data_hora_gmt ?? props.dataHora ?? dataFim,
          municipio: props.municipio ?? props.nome_municipio ?? 'Desconhecido',
          estado: props.estado ?? props.nome_estado ?? 'MG',
          distanciaKm: parseFloat(haversineKm(centerLat, centerLng, coords[1] ?? 0, coords[0] ?? 0).toFixed(1)),
          anguloGraus: parseFloat(bearingDeg(centerLat, centerLng, coords[1] ?? 0, coords[0] ?? 0).toFixed(1)),
        } as INPEFocus);
      }
    } catch { /* ignora ponto individual */ }
  }

  return foci;
}

/** Fallback: API legada do BDQueimadas */
async function fetchINPEFociLegacy(
  centerLat: number,
  centerLng: number
): Promise<INPEFocus[]> {
  const hoje = new Date();
  const dataFim = hoje.toISOString().split('T')[0];
  const dataInicio = new Date(hoje.getTime() - 48 * 60 * 60 * 1000)
    .toISOString()
    .split('T')[0];

  const url = 'https://queimadas.dgi.inpe.br/queimadas/bdqueimadas/api/focos';
  const response = await axios.get(url, {
    params: {
      latitude: centerLat,
      longitude: centerLng,
      raio: INPE_RADIUS_KM,
      dataInicio,
      dataFim,
    },
    timeout: 8000,
    maxRedirects: 5,
  });

  const data = response.data;
  const focos: any[] = Array.isArray(data)
    ? data
    : data?.focos ?? data?.data ?? [];

  return focos.map((f: any) => {
    const lat = parseFloat(f.latitude ?? f.lat ?? 0);
    const lng = parseFloat(f.longitude ?? f.lng ?? 0);
    return {
      id: f.id ?? f.uuid ?? String(Math.random()),
      lat,
      lng,
      dataHora: f.data_hora_gmt ?? f.dataHora ?? dataFim,
      municipio: f.municipio ?? f.nome_municipio ?? 'Desconhecido',
      estado: f.estado ?? f.nome_estado ?? 'MG',
      distanciaKm: parseFloat(haversineKm(centerLat, centerLng, lat, lng).toFixed(1)),
      anguloGraus: parseFloat(bearingDeg(centerLat, centerLng, lat, lng).toFixed(1)),
    } as INPEFocus;
  });
}

// ─── Classe principal ─────────────────────────────────────────────────────────

export class WildfireDetector {
  /**
   * Analisa as leituras atuais e fire probability derivada do desvio
   * CO real vs CO previsto para determinar se há indício de incêndio florestal.
   */
  async analisar(
    readings: SensorReading[],
    fireProbabilities: Map<string, number>
  ): Promise<WildfireAlert | null> {
    // ── Passo 1: identificar nós afetados ──────────────────────────────────
    const affectedNodes: AffectedNode[] = [];

    for (const reading of readings) {
      const fireProb = fireProbabilities.get(reading.nodeId) ?? 0;

      if (fireProb < FIRE_PROBABILITY_THRESHOLD) continue;

      affectedNodes.push({
        nodeId: reading.nodeId,
        nome: reading.name,
        fireProbability: parseFloat(fireProb.toFixed(4)),
        velocidadeSubida: 0,
        windSpeed: reading.windSpeed,
        windDirection: reading.windDirection,
        lat: reading.lat,
        lng: reading.lng,
      });
    }

    if (affectedNodes.length === 0) return null;

    // ── Passo 2: validar coerência geográfica ──────────────────────────────
    const maxDist = maxPairwiseDistanceKm(affectedNodes);
    const isGeoCoherent = maxDist <= MAX_NODE_DISTANCE_KM;
    if (!isGeoCoherent) {
      console.warn(
        `[WildfireDetector] Nós muito distantes (${maxDist.toFixed(1)} km) — possível falso positivo`
      );
    }

    // ── Passo 3: consultar INPE ──────────────────────────────────────────────
    const focosInpe = await fetchINPEFoci(
      MUNICIPIO_CENTER.lat,
      MUNICIPIO_CENTER.lng
    );

    // ── Passo 4: determinar nível do alerta ──────────────────────────────────
    let nivel: AlertLevel;

    if (affectedNodes.length >= EMERGENCY_NODE_COUNT && isGeoCoherent) {
      nivel = 'EMERGENCIA';
    } else if (focosInpe.length > 0) {
      nivel = 'ALERTA_CONFIRMADO';
    } else {
      nivel = 'SUSPEITA_LOCAL';
    }

    // ── Passo 5: gerar recomendações ─────────────────────────────────────────
    const recomendacoes = this.gerarRecomendacoes(nivel, affectedNodes);

    return {
      nivel,
      nos_afetados: affectedNodes,
      foco_inpe: focosInpe,
      direcao_estimada: null,
      aproximacaoRaioKm: 0,
      timestamp: new Date().toISOString(),
      recomendacoes,
    };
  }

  /** Gera recomendações de saúde pública de acordo com o nível do alerta */
  private gerarRecomendacoes(nivel: AlertLevel, nodes: AffectedNode[]): string[] {
    const recomendacoes: string[] = [];
    const nomesNos = nodes.map(n => n.nome).join(', ');

    recomendacoes.push(
      `Monitorar continuamente os nós afetados: ${nomesNos}.`
    );
    recomendacoes.push(
      'Alertar Secretaria Municipal de Meio Ambiente sobre elevação de CO e material particulado.'
    );
    recomendacoes.push(
      'Recomendar à população que evite atividade física ao ar livre nas próximas horas.'
    );

    if (nivel === 'ALERTA_CONFIRMADO' || nivel === 'EMERGENCIA') {
      recomendacoes.push(
        'Notificar Defesa Civil Municipal com os dados de localização estimada do foco.'
      );
      recomendacoes.push(
        'Alertar Unidades Básicas de Saúde (UBS) para reforço no atendimento respiratório.'
      );
      recomendacoes.push(
        'Comunicar escolas municipais para suspender atividades ao ar livre.'
      );
      recomendacoes.push(
        'Acionar o Corpo de Bombeiros com as coordenadas estimadas da origem.'
      );
    }

    if (nivel === 'EMERGENCIA') {
      recomendacoes.push(
        '⚠️ EMERGÊNCIA: múltiplos nós afetados simultaneamente — possível foco próximo ou em expansão.'
      );
      recomendacoes.push(
        'Acionar protocolo de evacuação preventiva das áreas mais próximas à origem estimada.'
      );
      recomendacoes.push(
        'Registrar ocorrência no sistema SIAM/SISEMA da SEMAD-MG imediatamente.'
      );
    }

    return recomendacoes;
  }
}
