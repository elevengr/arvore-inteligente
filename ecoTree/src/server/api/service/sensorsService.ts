import SensorsRepository from "../repository/sensorRepository";
import { SensorData, SensorReading, PredictionData } from "../typesAndInterfaces";
import formatResponse from "../utils/formatResponse";
import { WildfireDetector } from "../utils/WildfireDetector";
import { NODE_CONFIG, NodeConfig } from "../utils/Nodes";
import PredictionService from "./predictionService";

const sensorsRepository = new SensorsRepository();
const wildfireDetector = new WildfireDetector();
const predictionService = new PredictionService();

/** Limiar: CO real deve exceder CO previsto em quantos % para disparar alerta */
const CO_DEVIATION_THRESHOLD = 0.2;

export default class SensorsService {
  public listNodes(): NodeConfig[] {
    return NODE_CONFIG;
  }

  public async nodeLatest(nodeId: string) {
    const nodeData = await sensorsRepository.searchDataSensors(nodeId);
    if (nodeData.length === 0) {
      throw new Error(`Nenhum dado encontrado para o nó ${nodeId}`);
    }
    return formatResponse(nodeData[nodeData.length - 1]);
  }

  public async nodeHistory(nodeId: string) {
    const nodeData = await sensorsRepository.searchDataSensors(nodeId);
    return formatResponse(nodeData);
  }

  public async history() {
    const allData: SensorData[] = [];
    for (const node of NODE_CONFIG) {
      const nodeData = await sensorsRepository.searchDataSensors(node.id);
      allData.push(...nodeData);
    }
    return formatResponse(allData);
  }

  public async latest() {
    const latestPerNode: SensorData[] = [];
    for (const node of NODE_CONFIG) {
      const nodeData = await sensorsRepository.searchDataSensors(node.id);
      if (nodeData.length > 0) {
        latestPerNode.push(nodeData[nodeData.length - 1]);
      }
    }
    return formatResponse(latestPerNode);
  }

  public async checkWildfire() {
    const readings: SensorReading[] = [];
    const actualMap = new Map<string, number>();

    for (const node of NODE_CONFIG) {
      const nodeData = await sensorsRepository.searchDataSensors(node.id);
      if (nodeData.length === 0) continue;

      const latestReg = nodeData[nodeData.length - 1];

      actualMap.set(node.id, latestReg.co);

      readings.push({
        nodeId: node.id,
        name: node.name,
        lat: node.lat,
        lng: node.lng,
        co: latestReg.co,
        temperature: latestReg.temperature,
        humidity: latestReg.humidity ?? 50,
        windSpeed: 15,
        windDirection: 270,
        timestamp: new Date(),
      });
    }

    if (readings.length === 0) return null;

    const response = await predictionService.latest();
    const predictionsData = response.data as PredictionData[];

    const predictionsMap = new Map<string, { co: number; temperature: number; humidity: number }>();
    for (const p of predictionsData) {
      if (p.nodeId) predictionsMap.set(p.nodeId, { co: p.co, temperature: p.temperature, humidity: p.humidity });
    }

    const fireProbabilities = new Map<string, number>();
    for (const reading of readings) {
      const pred = predictionsMap.get(reading.nodeId);
      if (!pred || pred.co <= 0) {
        fireProbabilities.set(reading.nodeId, 0);
        continue;
      }

      const actualCo = actualMap.get(reading.nodeId) ?? 0;
      if (actualCo <= 0) {
        fireProbabilities.set(reading.nodeId, 0);
        continue;
      }

      // Guard: LSTM muito acima do real (>10x) → fallback 10 ppm
      let predictedCo = pred.co;
      if (predictedCo > actualCo * 10) {
        predictedCo = 10;
      }

      const deviation = (actualCo - predictedCo) / predictedCo;

      if (deviation > CO_DEVIATION_THRESHOLD) {
        const prob = Math.min(1, deviation / 0.5);
        fireProbabilities.set(reading.nodeId, prob);
      } else {
        fireProbabilities.set(reading.nodeId, 0);
      }
    }

    return await wildfireDetector.analisar(readings, fireProbabilities);
  }
}
