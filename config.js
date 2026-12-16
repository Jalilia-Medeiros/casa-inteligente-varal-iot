/* Padrões para teste acadêmico temporário. Não publique credenciais privadas. */
window.VARAL_CONFIG = Object.freeze({
  brokerHost: 'broker.hivemq.com',
  brokerPort: 8884,
  brokerPath: '/mqtt',
  clientId: 'VARAL-WEB',
  reconnectPeriod: 3000,
  connectTimeout: 10000,
  telemetryTimeout: 8000, // O firmware publica a cada 2000 ms.
  commandTimeout: 6500,
  topics: Object.freeze({
    telemetry: 'casa/varal/telemetria',
    status: 'casa/varal/status',
    command: 'casa/varal/comando',
    state: 'casa/varal/estado',
    mode: 'casa/varal/modo',
    events: 'casa/varal/eventos'
  })
});
