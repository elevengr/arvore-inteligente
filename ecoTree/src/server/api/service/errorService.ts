import ErrorRepository, { MetricRecord } from "../repository/errorRepository";

export interface ParamError {
  predicted: number;
  actual: number;
  absoluteError: number;
  percentageError: number;
}

export interface ErrorPoint {
  timestamp: string;
  co: ParamError;
  temperature: ParamError;
  humidity: ParamError;
}

export interface ParamSummary {
  mae: number;
  mape: number;
}

export interface ErrorSummary {
  co: ParamSummary;
  temperature: ParamSummary;
  humidity: ParamSummary;
}

const MAX_MS_DIFF = 5 * 60 * 1000;

function msDiff(a: string, b: string): number {
  return Math.abs(new Date(a).getTime() - new Date(b).getTime());
}

function pctErr(predicted: number, actual: number): number {
  if (actual === 0) return predicted === 0 ? 0 : 100;
  return Math.abs((actual - predicted) / actual) * 100;
}

function buildParam(predicted: number, actual: number): ParamError {
  return {
    predicted,
    actual,
    absoluteError: Math.abs(predicted - actual),
    percentageError: pctErr(predicted, actual),
  };
}

export default class ErrorService {
  private repo = new ErrorRepository();

  async getErrorData(lastHours = 24): Promise<{ data: ErrorPoint[]; summary: ErrorSummary }> {
    const [metrics, predictions] = await Promise.all([
      this.repo.fetchMetrics(lastHours),
      this.repo.fetchPredictions(lastHours),
    ]);

    const data: ErrorPoint[] = [];

    for (const pred of predictions) {
      const match = metrics
        .filter(m => m.nodeId === pred.nodeId)
        .reduce<MetricRecord | null>((best, m) => {
          const diff = msDiff(pred.timestamp, m.timestamp);
          if (diff > MAX_MS_DIFF) return best;
          if (!best || diff < msDiff(pred.timestamp, best.timestamp)) return m;
          return best;
        }, null);

      if (!match) continue;

      data.push({
        timestamp: pred.timestamp,
        co: buildParam(pred.co, match.co),
        temperature: buildParam(pred.temperature, match.temperature),
        humidity: buildParam(pred.humidity, match.humidity),
      });
    }

    function avg(arr: number[]): number {
      return arr.reduce((s, v) => s + v, 0) / (arr.length || 1);
    }

    const summary: ErrorSummary = {
      co:  { mae: avg(data.map(d => d.co.absoluteError)),  mape: avg(data.map(d => d.co.percentageError)) },
      temperature: { mae: avg(data.map(d => d.temperature.absoluteError)), mape: avg(data.map(d => d.temperature.percentageError)) },
      humidity:    { mae: avg(data.map(d => d.humidity.absoluteError)),   mape: avg(data.map(d => d.humidity.percentageError)) },
    };

    return { data, summary };
  }
}
