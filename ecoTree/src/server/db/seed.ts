import { Point } from "@influxdata/influxdb-client";
import { writeAPI } from "./config";
import { AppConfig } from "../../config";
import { NODE_CONFIG } from "../api/utils/Nodes";
import { initSerialListener, getLatestArduinoReading } from "../arduino/collectData";

const node = NODE_CONFIG[0];

initSerialListener();

const persistenciaIntervalId = setInterval(async () => {
  const reading = getLatestArduinoReading();
  if (!reading) return;

  const agora = new Date();

  const ponto = new Point("metrics")
    .tag("sensor_id", node.id)
    .tag("fonte", "arduino")
    .floatField("temperature", reading.temperature)
    .floatField("humidity", reading.humidity)
    .floatField("co", reading.co)
    .intField("mq7_raw", reading.mq7Raw)
    .intField("co_ppm", reading.co)
    .timestamp(agora);

  try {
    writeAPI.writePoint(ponto);
    await writeAPI.flush();
    console.log(
      `[Influx - ${node.name}] ${agora.toLocaleTimeString()} | ` +
      `CO: ${reading.co} ppm | Temp: ${reading.temperature.toFixed(1)} °C | ` +
      `UMID: ${reading.humidity.toFixed(1)}%`
    );
  } catch (error) {
    console.error("[Influx] Erro ao salvar:", error);
  }
}, AppConfig.intervaloS);

process.on("SIGINT", async () => {
  console.log("\n[Influx] Encerrando...");
  try {
    await writeAPI.close();
  } catch (error) {
    console.error("[Influx] Erro ao fechar conexao:", error);
  }
  clearInterval(persistenciaIntervalId);
  process.exit(0);
});

export default persistenciaIntervalId;
