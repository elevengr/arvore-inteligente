import { queryAPI } from "../../db/config";

export interface MetricRecord {
  timestamp: string;
  nodeId: string;
  co: number;
  temperature: number;
  humidity: number;
}

export interface PredictionRecord {
  timestamp: string;
  nodeId: string;
  co: number;
  temperature: number;
  humidity: number;
}

export default class ErrorRepository {
  public async fetchMetrics(lastHours = 24): Promise<MetricRecord[]> {
    const flux = `
      from(bucket: "${process.env.INFLUX_BUCKET}")
        |> range(start: -${lastHours}h)
        |> filter(fn: (r) => r["_measurement"] == "metrics")
        |> filter(fn: (r) => r["_field"] == "co" or r["_field"] == "temperature" or r["_field"] == "humidity")
        |> pivot(rowKey:["_time"], columnKey: ["_field"], valueColumn: "_value")
        |> sort(columns: ["_time"], desc: false)
    `;
    const records: MetricRecord[] = [];
    try {
      return new Promise((resolve, reject) => {
        queryAPI.queryRows(flux, {
          next(row, tableMeta) {
            const o = tableMeta.toObject(row);
            records.push({
              timestamp: o._time,
              nodeId: o.sensor_id ?? "unknown",
              co: o.co ?? 0,
              temperature: o.temperature ?? 0,
              humidity: o.humidity ?? 0,
            });
          },
          error(err) { reject(err); },
          complete() { resolve(records); },
        });
      });
    } catch {
      return [];
    }
  }

  public async fetchPredictions(lastHours = 24): Promise<PredictionRecord[]> {
    const flux = `
      from(bucket: "${process.env.INFLUX_BUCKET}")
        |> range(start: -${lastHours}h)
        |> filter(fn: (r) => r["_measurement"] == "predictions")
        |> pivot(rowKey:["_time"], columnKey: ["_field"], valueColumn: "_value")
        |> sort(columns: ["_time"], desc: false)
    `;
    const records: PredictionRecord[] = [];
    try {
      return new Promise((resolve, reject) => {
        queryAPI.queryRows(flux, {
          next(row, tableMeta) {
            const o = tableMeta.toObject(row);
            records.push({
              timestamp: o._time,
              nodeId: o.sensor_id ?? "unknown",
              co: o.co ?? 0,
              temperature: o.temperature ?? 0,
              humidity: o.humidity ?? 0,
            });
          },
          error(err) { reject(err); },
          complete() { resolve(records); },
        });
      });
    } catch {
      return [];
    }
  }
}
