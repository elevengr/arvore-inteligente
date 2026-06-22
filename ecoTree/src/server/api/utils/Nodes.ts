export interface NodeConfig {
  id: string;
  name: string;
  lat: number;
  lng: number;
  descricao: string;
}

export const MUNICIPIO_CENTER = {
  lat: -20.256367820541733,
  lng: -42.03441984052591,
  nome: 'Manhuacu',
  estado: 'MG',
};

export const NODE_CONFIG: NodeConfig[] = [
  {
    id: 'station_center',
    name: 'Estacao Central / Manhuacu',
    lat: -20.256367820541733,
    lng: -42.03441984052591,
    descricao: 'Arduino com sensores BME280 + MQ-7 para monitoramento ambiental',
  },
];

export function getNodeConfig(nodeId: string): NodeConfig | undefined {
  return NODE_CONFIG.find(n => n.id === nodeId);
}