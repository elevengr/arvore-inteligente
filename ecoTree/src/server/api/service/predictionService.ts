import { SensorData, PredictionData } from "../typesAndInterfaces";
import PredictionRepository from "../repository/predictionRepository";
import SensorsRepository from "../repository/sensorRepository";
import modelTrained from "../../core/modelTrained";
import formatResponse from "../utils/formatResponse";
import { NODE_CONFIG } from "../utils/Nodes";

const sensorsRepository = new SensorsRepository();
const predictionRepository = new PredictionRepository();

export default class PredictionService {
  public async nodeLatest(nodeId: string) {
    const nodeData: SensorData[] = await sensorsRepository.searchDataSensors(nodeId);
    if (nodeData.length < 10) {
      throw new Error("Dados insuficientes para previsão do nó " + nodeId);
    }

    const pred = await modelTrained(nodeData);
    pred.nodeId = nodeId;

    // Tenta salvar em background — falha não impede resposta
    predictionRepository.writingDataPrediction([pred]).catch(err =>
      console.warn("[PredictionService] Não foi salvar predição no InfluxDB:", err.message)
    );

    return formatResponse(pred);
  }

  public async latest() {
    const predictions: PredictionData[] = [];

    for (const node of NODE_CONFIG) {
      const nodeData: SensorData[] = await sensorsRepository.searchDataSensors(node.id);
      if (nodeData.length < 10) continue;

      const pred = await modelTrained(nodeData);
      pred.nodeId = node.id;
      predictions.push(pred);
    }

    if (predictions.length === 0) {
      throw new Error("Dados insuficientes para gerar previsões.");
    }

    // Tenta salvar em background
    predictionRepository.writingDataPrediction(predictions).catch(err =>
      console.warn("[PredictionService] Não foi salvar predição no InfluxDB:", err.message)
    );

    return formatResponse(predictions);
  }
}
