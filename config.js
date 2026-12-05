/* Configurações padrão do Casa Inteligente — Varal IoT.
   Não coloque credenciais privadas em um repositório público. */
window.VARAL_CONFIG = {
  demoMode: true,
  brokerUrl: "",
  username: "",
  password: "",
  topics: {
    sensors: "casa/varal/sensores",
    command: "casa/varal/comando",
    state: "casa/varal/estado",
    led: "casa/varal/led"
  },
  reconnectPeriod: 3000
};