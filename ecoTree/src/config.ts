export interface AppConfig {
  debugMode: boolean;
  intervaloS: number;
  passoTempoMinutos: number;
  modelTrainingEpochs?: number;
  lat: number,
  lon: number,
  jsonDataSensorsPath: string,
  jsonDataPredictionsPath: string
}

export const AppConfig: AppConfig = {
  debugMode: true,
  intervaloS: 60 * 1000,
  lat: -20.2581,
  lon: -42.0336,
  passoTempoMinutos: 5,
  modelTrainingEpochs: 10,
  jsonDataSensorsPath: "Data_Sensors.json",
  jsonDataPredictionsPath: "Data_Predictions.json",
};
