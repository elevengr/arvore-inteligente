import { Point } from "@influxdata/influxdb-client";
import { SensorData } from "../typesAndInterfaces";
import { queryAPI, writeAPI } from "../../db/config";

export default class SensorsRepository {

    public async writingDataSensors(data: SensorData[]): Promise<boolean> {
        if (!data || data.length === 0) {
            throw new Error("Data is required and cannot be empty");
        }

        try {
            for (const registro of data) {
                const { co, temperature, nodeId, latitude, longitude, humidity, mq7Raw, co_ppm } = registro;

                const point = new Point("metrics")
                    .tag("sensor_id", nodeId || "station_center")
                    .floatField("co", co)
                    .floatField("temperature", temperature);

                if (latitude != null) point.floatField("latitude", latitude);
                if (longitude != null) point.floatField("longitude", longitude);
                if (humidity != null) point.floatField("humidity", humidity);

                if (mq7Raw != null) point.intField("mq7_raw", mq7Raw);
                if (co_ppm != null) point.intField("co_ppm", co_ppm);

                writeAPI.writePoint(point);
            }

            await writeAPI.flush();
            return true;

        } catch (error) {
            console.error("[Influx-Repository] Erro ao gravar dados:", error);
            throw new Error("Failed to write sensor data to InfluxDB.");
        }
    }

    public async searchDataSensors(nodeId?: string): Promise<SensorData[]> {

        let tagFilter = '';
        if (nodeId) {
            tagFilter = `|> filter(fn: (r) => r["sensor_id"] == "${nodeId}")`;
        }

        const fluxQuery = `
            from(bucket: "${process.env.INFLUX_BUCKET || 'sua-bucket'}")
                |> range(start: -24h)
                |> filter(fn: (r) => r["_measurement"] == "metrics")
                |> filter(fn: (r) => r["_field"] == "co" or r["_field"] == "temperature" or r["_field"] == "humidity" or r["_field"] == "mq7_raw" or r["_field"] == "co_ppm")
                ${tagFilter}
                |> pivot(rowKey:["_time"], columnKey: ["_field"], valueColumn: "_value")
                |> sort(columns: ["_time"], desc: false)
        `;

        const listaRegistros: SensorData[] = [];

        try {
            return new Promise((resolve, reject) => {
                queryAPI.queryRows(fluxQuery, {
                    next(row, tableMeta) {
                        const o = tableMeta.toObject(row);

                        listaRegistros.push({
                            nodeId:      nodeId || undefined,
                            latitude:    o.latitude ?? undefined,
                            longitude:   o.longitude ?? undefined,
                            co:          o.co      ?? 0,
                            temperature: o.temperature,
                            humidity:    o.humidity ?? undefined,
                            mq7Raw:      o.mq7_raw ?? undefined,
                            co_ppm:      o.co_ppm ?? undefined,
                        });
                    },
                    error(error) {
                        console.error("[Influx-Repository] Erro na query Flux:", error);
                        reject(error);
                    },
                    complete() {
                        resolve(listaRegistros);
                    },
                });
            });
        } catch (error) {
            console.error("[Influx-Repository] Erro ao buscar dados:", error);
            return [];
        }
    }
}
