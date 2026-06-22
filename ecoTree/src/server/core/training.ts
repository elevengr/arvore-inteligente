import model from "./model.js";
import * as tf from '@tensorflow/tfjs';
import fs from 'fs';
import { AppConfig } from "../../config";
import "@tensorflow/tfjs-node";

interface Entrada {
  co2: number;
  temperature: number;
  humidity: number;
}

async function main() {
  const caminhoJson = 'dados_treino.json';

  if (!fs.existsSync(caminhoJson)) {
    console.error(`[TREINO] Arquivo ${caminhoJson} não encontrado. Execute o script de coleta primeiro.`);
    process.exit(1);
  }

  console.log(`[TREINO] Carregando dados de ${caminhoJson}...`);
  const rawData = fs.readFileSync(caminhoJson, 'utf-8');
  const cache: Entrada[] = JSON.parse(rawData);

  const dataLimpa: Entrada[] = [];

  for (const register of cache) {
    if (
      register.co2 !== undefined &&
      register.humidity !== undefined &&
      register.temperature !== undefined
    ) {
      dataLimpa.push({
        co2: register.co2,
        humidity: register.humidity,
        temperature: register.temperature
      });
    }
  }

  console.log(`[TREINO] Dados processados: ${dataLimpa.length} registros prontos.`);

  if (dataLimpa.length < 11) {
    console.error('Dados insuficientes para janelas LSTM.');
    process.exit(1);
  }

  const extrairMinMax = (arr: number[]) => arr.reduce(
    (acc, val) => ({ min: Math.min(acc.min, val), max: Math.max(acc.max, val) }),
    { min: arr[0], max: arr[0] }
  );

  const stats = {
    co2: extrairMinMax(dataLimpa.map(r => r.co2)),
    humidity: extrairMinMax(dataLimpa.map(r => r.humidity)),
    temperature: extrairMinMax(dataLimpa.map(r => r.temperature))
  };

  fs.writeFileSync('./src/server/core/model/stats.json', JSON.stringify(stats, null, 2));
  console.log('[TREINO] Stats de normalização salvos');

  const normalize = (val: number, min: number, max: number) =>
    max === min ? 0 : (val - min) / (max - min);

  const windowSize = 10;
  const xsData: number[][][] = [];
  const ysValores: number[][] = [];

  for (let i = windowSize; i < dataLimpa.length; i++) {
    const window = dataLimpa.slice(i - windowSize, i).map(row => [
      normalize(row.co2, stats.co2.min, stats.co2.max),
      normalize(row.humidity, stats.humidity.min, stats.humidity.max),
      normalize(row.temperature, stats.temperature.min, stats.temperature.max)
    ]);

    xsData.push(window);

    const proxima = dataLimpa[i];
    ysValores.push([
      normalize(proxima.co2, stats.co2.min, stats.co2.max),
      normalize(proxima.humidity, stats.humidity.min, stats.humidity.max),
      normalize(proxima.temperature, stats.temperature.min, stats.temperature.max)
    ]);
  }

  console.log(`[TREINO] Janelas criadas: ${xsData.length} (windowSize=${windowSize})`);

  const xs = tf.tensor3d(xsData, [xsData.length, windowSize, 3]);
  const ysValoresTensor = tf.tensor2d(ysValores, [ysValores.length, 3]);

  console.log('[TREINO] Iniciando treino LSTM...');

  await model.fit(xs, ysValoresTensor, {
    epochs: AppConfig.modelTrainingEpochs,
    batchSize: 1024,
    callbacks: {
      onEpochEnd: (epoch, logs) => {
        if (epoch % 10 === 0) {
          console.log(`[TREINO] Epoch ${epoch}: loss = ${logs?.loss.toFixed(4)}, mae = ${logs?.mae.toFixed(4)}`);
        }
      }
    }
  });

  // Salva modelo
  await model.save('file://./src/server/core/model');
  console.log('[TREINO] Modelo salvo!');
}

main().catch(err => console.error(err));
