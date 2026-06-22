import { Point } from "@influxdata/influxdb-client";
import { PredictionData } from "../typesAndInterfaces";
import { queryAPI, writeAPI } from "../../db/config";

export default class PredictionRepository {
  public async writingDataPrediction(dataList: PredictionData[]): Promise<boolean> {
    if (!dataList || dataList.length === 0) {
      throw new Error("Data is required");
    }

    try {
      for (const data of dataList) {
        const point = new Point("predictions")
          .tag("model_version", "lstm_v1")
          .tag("sensor_id", data.nodeId || "unknown")
          .floatField("co", data.co)
          .floatField("temperature", data.temperature)
          .floatField("humidity", data.humidity);

        writeAPI.writePoint(point);
      }

      await writeAPI.flush();
      return true;
    } catch (error) {
      console.error("[Influx-Prediction] Erro ao gravar predição:", error);
      throw new Error("Failed to write prediction data to InfluxDB.");
    }
  }

  public async searchDataPrediction(): Promise<PredictionData[]> {
    const fluxQuery = `
      from(bucket: "${process.env.INFLUX_BUCKET}")
        |> range(start: -24h)
        |> filter(fn: (r) => r["_measurement"] == "predictions")
        |> pivot(rowKey:["_time"], columnKey: ["_field"], valueColumn: "_value")
        |> sort(columns: ["_time"], desc: false)
    `;

    const predictions: PredictionData[] = [];

    try {
      return new Promise((resolve, reject) => {
        queryAPI.queryRows(fluxQuery, {
          next(row, tableMeta) {
            const o = tableMeta.toObject(row);

            predictions.push({
              nodeId: o.sensor_id,
              co: o.co ?? 0,
              temperature: o.temperature ?? 0,
              humidity: o.humidity ?? 0,
              timestamp: o._time,
            });
          },
          error(error) {
            console.error("[Influx-Prediction] Erro na query Flux:", error);
            reject(error);
          },
          complete() {
            resolve(predictions);
          },
        });
      });
    } catch (error) {
      console.error("[Influx-Prediction] Erro ao buscar predições:", error);
      return [];
    }
  }
}
