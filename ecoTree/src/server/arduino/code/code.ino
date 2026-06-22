#include <Wire.h>
#include <Adafruit_Sensor.h>
#include <Adafruit_BME280.h>

const int pinoMQ7 = A0;

Adafruit_BME280 bme; 

void setup() {
  Serial.begin(9600);
  Serial.println(F("[EcoTree] Inicializando Estação IoT..."));

  if (!bme.begin(0x76)) {
    Serial.println(F("Aviso: Sensor BME280 não encontrado no endereço 0x76. A tentar 0x77..."));
    if (!bme.begin(0x77)) {
      Serial.println(F("Erro Crítico: Nenhum sensor de clima (BME280) detetado! Verifique as conexões SDA/SCL."));
    }
  }

  Serial.println(F("Aquecendo o filamento do MQ-7... Aguarde a estabilização térmica."));
}

void loop() {
  int leituraMQ7Bruta = analogRead(pinoMQ7);
  
  float voltagemMQ7 = leituraMQ7Bruta * (5.0 / 1023.0);

  int coPPM = map(leituraMQ7Bruta, 0, 1023, 0, 500);

  float temperatura = bme.readTemperature();
  float humidade = bme.readHumidity();
  float pressao = bme.readPressure() / 100.0F;

  Serial.print("NODE_ID:station_center");
  Serial.print("|TEMP:");
  Serial.print(temperatura, 2);
  Serial.print("|UMID:");
  Serial.print(humidade, 2);
  Serial.print("|PRES:");
  Serial.print(pressao, 2);
  Serial.print("|MQ7_RAW:");
  Serial.print(leituraMQ7Bruta);
  Serial.print("|CO_PPM:");
  Serial.println(coPPM);

  delay(2000);
}