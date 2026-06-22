import { SerialPort } from 'serialport';
import { ReadlineParser } from '@serialport/parser-readline';

interface ArduinoReading {
  nodeId: string;
  temperature: number;
  humidity: number;
  mq7Raw: number;
  co: number;
}

let latestReadings: ArduinoReading | null = null;

export function getLatestArduinoReading(): ArduinoReading | null {
  return latestReadings;
}

export async function initSerialListener() {
  const portPath = process.env.SERIAL_PORT || (process.platform === 'win32' ? 'COM3' : '/dev/ttyUSB0');
  const port = new SerialPort({ path: portPath, baudRate: 9600 });

  port.on('error', (err) => {
    console.error(`[Serial] Erro na porta ${portPath}:`, err.message);
  });

  const parser = port.pipe(new ReadlineParser({ delimiter: '\r\n' }));

  parser.on('data', (data: string) => {
    const trimmed = data.trim();
    if (!trimmed) return;

    const record: Record<string, string> = {};
    const parts = trimmed.split('|');
    for (const part of parts) {
      const colonIdx = part.indexOf(':');
      if (colonIdx === -1) continue;
      const key = part.slice(0, colonIdx).trim();
      const value = part.slice(colonIdx + 1).trim();
      record[key] = value;
    }

    latestReadings = {
      nodeId: record.NODE_ID || 'station_center',
      temperature: parseFloat(record.TEMP) || 0,
      humidity: parseFloat(record.UMID) || 0,
      mq7Raw: parseInt(record.MQ7_RAW) || 0,
      co: parseInt(record.CO_PPM) || 0,
    };

    console.log(
      `[Serial] ${latestReadings.nodeId} — CO: ${latestReadings.co} ppm | ` +
      `Temp: ${latestReadings.temperature.toFixed(1)} °C | ` +
      `UMID: ${latestReadings.humidity.toFixed(1)}%`
    );
  });
}

if (require.main === module) {
  initSerialListener();
}
