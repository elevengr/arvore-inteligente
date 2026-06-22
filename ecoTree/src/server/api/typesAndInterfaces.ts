interface SensorData {
  nodeId?: string;
  latitude?: number;
  longitude?: number;
  co: number;
  temperature: number;
  humidity?: number;
  mq7Raw?: number;
  co_ppm?: number;
}

interface PredictionData {
  nodeId?: string;
  co: number;
  temperature: number;
  humidity: number;
  timestamp?: string;
}

type AlertLevel = 'SUSPEITA_LOCAL' | 'ALERTA_CONFIRMADO' | 'EMERGENCIA';

interface SensorReading {
  nodeId: string;
  name: string;
  lat: number;
  lng: number;
  co: number;
  temperature: number;
  humidity: number;
  windSpeed: number;
  windDirection: number;
  timestamp: Date;
}

interface INPEFocus {
  id: string;
  lat: number;
  lng: number;
  dataHora: string;
  municipio: string;
  estado: string;
  distanciaKm: number;
  anguloGraus: number;
}

interface AffectedNode {
  nodeId: string;
  nome: string;
  fireProbability: number;
  velocidadeSubida: number;
  windSpeed: number;
  windDirection: number;
  lat: number;
  lng: number;
}

interface WildfireAlert {
  nivel: AlertLevel;
  nos_afetados: AffectedNode[];
  foco_inpe: INPEFocus[];
  direcao_estimada: { lat: number; lng: number } | null;
  aproximacaoRaioKm: number;
  timestamp: string;
  recomendacoes: string[];
}

export {
  SensorData,
  PredictionData,
  SensorReading,
  INPEFocus,
  AffectedNode,
  WildfireAlert,
  AlertLevel
};
