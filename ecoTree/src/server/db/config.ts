import { InfluxDB } from "@influxdata/influxdb-client";
import dotenv from "dotenv";

dotenv.config();

const url = process.env.INFLUX_URL;
const token = process.env.INFLUX_TOKEN;
const org = process.env.INFLUX_ORG || process.env.INFLUX_ORGANIZATION;
const bucket = process.env.INFLUX_BUCKET;

if (!url || !token || !org || !bucket) {
  console.error("❌ Erro: Alguma variável de ambiente do InfluxDB está faltando no arquivo .env!");
  console.error("Certifique-se de definir INFLUX_URL, INFLUX_TOKEN, INFLUX_BUCKET e INFLUX_ORG (ou INFLUX_ORGANIZATION).");
  process.exit(1);
}

const cliente = new InfluxDB({ url, token });

const writeAPI = cliente.getWriteApi(org, bucket, "ns", {
  batchSize: 1,
  flushInterval: 1000,
});

const queryAPI = cliente.getQueryApi(org);

export { writeAPI, queryAPI };
