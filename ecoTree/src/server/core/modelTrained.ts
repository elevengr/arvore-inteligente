import * as tf from '@tensorflow/tfjs'
import fs from 'fs'
import path from 'path'
import { SensorData, PredictionData } from '../api/typesAndInterfaces'

interface Stats {
  [key: string]: { min: number, max: number }
}

const WINDOW_SIZE = 10

/** Fator de conversão: Arduino CO_PPM → µg/m³ (treino Open-Meteo).
 *  Arduino mapeia ADC 0-1023 → 0-500 ppm linearmente.
 *  Treino Open-Meteo: carbon_monoxide em µg/m³, média ~136.
 *  Arduino em ar limpo ~9-10 → fator ≈ 136/10 = 13.6.
 */
const CO_PPM_TO_UGM3 = 13.6

const modelTrained = async (historico: SensorData[]): Promise<PredictionData> => {
  try {
    const modelDir = path.resolve(process.cwd(), 'src/server/core/model')
    const modelJSON = JSON.parse(fs.readFileSync(path.join(modelDir, 'model.json'), 'utf-8'))
    const weightBuffer = fs.readFileSync(path.join(modelDir, 'weights.bin'))

    const modelArtifacts: tf.io.ModelArtifacts = {
      modelTopology: modelJSON.modelTopology,
      weightSpecs: modelJSON.weightsManifest[0].weights,
      weightData: weightBuffer.buffer,
    }

    const model = await tf.loadLayersModel(tf.io.fromMemory(modelArtifacts))

    const stats: Stats = JSON.parse(
      fs.readFileSync(path.join(modelDir, 'stats.json'), 'utf-8')
    )

    const normalize = (val: number, key: string) =>
      (val - stats[key].min) / (stats[key].max - stats[key].min)

    const denormalize = (val: number, key: string) =>
      val * (stats[key].max - stats[key].min) + stats[key].min

    const latest10 = historico.slice(-WINDOW_SIZE)
    const windowData = latest10.map(input => [
      normalize(input.co * CO_PPM_TO_UGM3, 'co2'),
      normalize(input.humidity ?? 50, 'humidity'),
      normalize(input.temperature ?? 25, 'temperature'),
    ])

    const inputNorm = tf.tensor3d([windowData])
    const result = model.predict(inputNorm) as tf.Tensor
    const normalized = Array.from(result.dataSync())

    const coNorm = normalized[0]
    const tempNorm = normalized[1]
    const humidNorm = normalized[2]

    const predictedCo = denormalize(coNorm, 'co2')
    const predictedCoPpm = Math.round(predictedCo / CO_PPM_TO_UGM3)

    return {
      co: predictedCoPpm,
      temperature: parseFloat(denormalize(tempNorm, 'temperature').toFixed(1)),
      humidity: parseFloat(denormalize(humidNorm, 'humidity').toFixed(1)),
    }
  } catch (error) {
    console.error('[ModelTrained] Erro na inferência:', error)
    throw error
  }
}

export default modelTrained
