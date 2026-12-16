/*
  CASA INTELIGENTE — VARAL IoT | IFPA Campus Bragança

  Hardware informado:
    ESP32 Dev Module
    Sensor de chuva digital: VCC=3V3, GND=GND, DO=GPIO 19
    Servo: sinal=GPIO 18, vermelho=fonte regulada 5V,
           marrom=GND (GND da fonte em comum com GND do ESP32)

  Bibliotecas da Arduino IDE:
    - ESP32Servo
    - PubSubClient

  IMPORTANTE:
    - O painel usa MQTT por WebSocket (WSS/8884).
    - A ESP32 usa MQTT TCP (1883).
    - Ajuste o Wi-Fi antes de enviar o programa.
    - O broker público HiveMQ é compartilhado.
*/

#include <WiFi.h>
#include <WiFiClient.h>
#include <PubSubClient.h>
#include <ESP32Servo.h>

// ===== WI-FI =====
const char* WIFI_SSID = "COLOQUE_O_NOME_DO_WIFI";
const char* WIFI_PASSWORD = "COLOQUE_A_SENHA_DO_WIFI";

// ===== MQTT =====
const char* MQTT_HOST = "broker.hivemq.com";
const uint16_t MQTT_PORT = 1883;

const char* TOPIC_TELEMETRIA = "casa/varal/telemetria";
const char* TOPIC_STATUS = "casa/varal/status";
const char* TOPIC_COMANDO = "casa/varal/comando";
const char* TOPIC_ESTADO = "casa/varal/estado";
const char* TOPIC_MODO = "casa/varal/modo";
const char* TOPIC_EVENTOS = "casa/varal/eventos";
const char* TOPIC_SENSORES = "casa/varal/sensores";

// ===== PINOS E SENTIDOS =====
const int PIN_SENSOR_CHUVA = 19;
const int PIN_SERVO = 18;

// Conforme o comportamento relatado: estes ângulos invertem o movimento anterior.
const int ANGULO_ESTENDIDO = 90;
const int ANGULO_RECOLHIDO = 0;

// Sensor digital de chuva: LOW indica superfície molhada; HIGH indica seca.
// Se o módulo específico tiver saída invertida, confirme no Monitor Serial.
const int NIVEL_SENSOR_COM_CHUVA = LOW;

// Exige leitura contínua pelo tempo abaixo antes de aceitar mudança do sensor.
const unsigned long TEMPO_ESTABILIZACAO_CHUVA = 1500;
const unsigned long INTERVALO_TELEMETRIA = 2000;

WiFiClient wifiClient;
PubSubClient mqtt(wifiClient);
Servo servoVaral;

// Começa em MANUAL para impedir movimento automático inesperado ao ligar.
bool modoAutomatico = false;
bool chuvaDetectada = false;
String estadoVaral = "estendido";

int ultimaLeituraBruta = LOW;
unsigned long inicioLeituraEstavel = 0;
unsigned long ultimaTelemetria = 0;
bool sincronizarAoEntrarNoAutomatico = false;

bool lerChuva() {
  return digitalRead(PIN_SENSOR_CHUVA) == NIVEL_SENSOR_COM_CHUVA;
}

void publicarEstado() {
  if (mqtt.connected()) mqtt.publish(TOPIC_ESTADO, estadoVaral.c_str(), true);
}

void publicarModo() {
  if (mqtt.connected()) {
    mqtt.publish(TOPIC_MODO, modoAutomatico ? "automatico" : "manual", true);
  }
}

void publicarEvento(const String& evento) {
  Serial.println(evento);
  if (mqtt.connected()) mqtt.publish(TOPIC_EVENTOS, evento.c_str());
}

void moverVaral(bool recolher, const char* origem) {
  String novoEstado = recolher ? "recolhido" : "estendido";
  if (estadoVaral == novoEstado) return;

  servoVaral.write(recolher ? ANGULO_RECOLHIDO : ANGULO_ESTENDIDO);
  delay(700);
  estadoVaral = novoEstado;
  publicarEstado();
  publicarEvento(String("Varal ") + estadoVaral + " - " + origem);
}

void callback(char* topic, byte* payload, unsigned int length) {
  String mensagem;
  for (unsigned int i = 0; i < length; i++) mensagem += (char)payload[i];
  mensagem.trim();
  String topico = String(topic);

  if (topico == TOPIC_MODO) {
    // O painel/broker pode repetir mensagens MQTT retidas. Só muda o modo
    // quando há uma transição real; isso evita rearmar a sincronização
    // repetidamente e fazer o servo abrir/fechar sem parar.
    if (mensagem == "manual") {
      if (modoAutomatico) {
        modoAutomatico = false;
        sincronizarAoEntrarNoAutomatico = false;
        publicarModo();
        publicarEvento("Modo manual ativado");
      }
    } else if (mensagem == "automatico") {
      if (!modoAutomatico) {
        modoAutomatico = true;
        sincronizarAoEntrarNoAutomatico = true;
        publicarModo();
        publicarEvento("Modo automatico ativado; aguardando leitura estavel do sensor");
      }
    }
    return;
  }

  // Comandos manuais só são aceitos quando o modo manual está ativo.
  if (topico == TOPIC_COMANDO && !modoAutomatico) {
    if (mensagem == "recolhido") {
      moverVaral(true, "comando manual do painel");
    } else if (mensagem == "estendido") {
      moverVaral(false, "comando manual do painel");
    }
  }
}

void conectarWiFi() {
  if (WiFi.status() == WL_CONNECTED) return;

  Serial.print("Conectando ao Wi-Fi");
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  unsigned long inicio = millis();

  while (WiFi.status() != WL_CONNECTED && millis() - inicio < 20000) {
    delay(500);
    Serial.print(".");
  }

  Serial.println();
  if (WiFi.status() == WL_CONNECTED) {
    Serial.print("Wi-Fi conectado. IP: ");
    Serial.println(WiFi.localIP());
  } else {
    Serial.println("Wi-Fi desconectado; nova tentativa em breve.");
  }
}

void conectarMQTT() {
  if (mqtt.connected() || WiFi.status() != WL_CONNECTED) return;

  String clientId = "ESP32-Varal-" + String((uint32_t)ESP.getEfuseMac(), HEX);
  Serial.print("Conectando ao broker MQTT...");

  if (mqtt.connect(clientId.c_str())) {
    Serial.println(" conectado");

    // Publica MANUAL retido antes de assinar o tópico, evitando recuperar
    // um modo AUTOMÁTICO antigo que tenha ficado salvo no broker.
    modoAutomatico = false;
    mqtt.publish(TOPIC_MODO, "manual", true);
    mqtt.subscribe(TOPIC_COMANDO);
    mqtt.subscribe(TOPIC_MODO);

    mqtt.publish(TOPIC_STATUS, "online", true);
    publicarEstado();
    publicarEvento("ESP32 conectada ao broker; modo manual inicial");
  } else {
    Serial.print(" falhou, estado=");
    Serial.println(mqtt.state());
  }
}

void publicarTelemetria() {
  if (!mqtt.connected()) return;

  String json = "{\"chuva\":";
  json += chuvaDetectada ? "true" : "false";
  json += ",\"varal\":\"" + estadoVaral + "\",\"modo\":\"";
  json += modoAutomatico ? "automatico" : "manual";
  json += "\"}";
  mqtt.publish(TOPIC_TELEMETRIA, json.c_str(), true);
}

void setup() {
  Serial.begin(115200);

  pinMode(PIN_SENSOR_CHUVA, INPUT);

  // Captura a leitura inicial e inicia o temporizador de estabilização.
  ultimaLeituraBruta = digitalRead(PIN_SENSOR_CHUVA);
  inicioLeituraEstavel = millis();
  chuvaDetectada = (ultimaLeituraBruta == NIVEL_SENSOR_COM_CHUVA);

  servoVaral.setPeriodHertz(50);
  servoVaral.attach(PIN_SERVO, 500, 2400);
  servoVaral.write(ANGULO_ESTENDIDO);
  estadoVaral = "estendido";

  Serial.println("Sistema iniciado em modo MANUAL.");
  Serial.print("Leitura inicial DO (GPIO 19): ");
  Serial.println(ultimaLeituraBruta == HIGH ? "HIGH" : "LOW");
  Serial.print("Sensor inicialmente indica: ");
  Serial.println(chuvaDetectada ? "CHUVA" : "SECO");

  mqtt.setServer(MQTT_HOST, MQTT_PORT);
  mqtt.setCallback(callback);
  mqtt.setBufferSize(256);

  conectarWiFi();
  conectarMQTT();
}

void loop() {
  if (WiFi.status() != WL_CONNECTED) conectarWiFi();
  if (!mqtt.connected()) conectarMQTT();
  mqtt.loop();

  // Debounce: só aceita a nova condição depois de permanecer estável.
  int leituraAtual = digitalRead(PIN_SENSOR_CHUVA);
  if (leituraAtual != ultimaLeituraBruta) {
    ultimaLeituraBruta = leituraAtual;
    inicioLeituraEstavel = millis();
  }

  if (millis() - inicioLeituraEstavel >= TEMPO_ESTABILIZACAO_CHUVA) {
    bool chuvaEstavel = (ultimaLeituraBruta == NIVEL_SENSOR_COM_CHUVA);

    if (chuvaEstavel != chuvaDetectada) {
      chuvaDetectada = chuvaEstavel;
      publicarEvento(chuvaDetectada ? "Sensor confirmou CHUVA" : "Sensor confirmou TEMPO SECO");

      if (modoAutomatico) {
        moverVaral(chuvaDetectada, "automacao do sensor");
      }
    }

    // Ao entrar no automático, aplica uma única vez a condição estabilizada.
    // A flag só é armada na transição MANUAL -> AUTOMÁTICO.
    if (modoAutomatico && sincronizarAoEntrarNoAutomatico) {
      sincronizarAoEntrarNoAutomatico = false;
      moverVaral(chuvaDetectada, "sincronizacao inicial do modo automatico");
    }
  }

  if (millis() - ultimaTelemetria >= INTERVALO_TELEMETRIA) {
    ultimaTelemetria = millis();
    publicarTelemetria();
  }

  delay(10);
}
