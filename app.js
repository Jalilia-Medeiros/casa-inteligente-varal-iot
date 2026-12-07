const $ = (id) => document.getElementById(id);
const state = {
  connected: false,
  connecting: false,
  rain: null,
  position: 'desconhecido',
  automatic: true,
  client: null,
  events: [],
  lastTelemetry: null
};
const now = () => new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
let toastTimer;
function toast(message) {
  const el = $('toast');
  if (!el) return;
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2800);
}
function logEvent(title, detail, type = 'info') {
  state.events.unshift({ title, detail, time: now(), type });
  state.events = state.events.slice(0, 30);
  renderEvents();
}
function renderEvents() {
  const list = $('activityList');
  if (!list) return;
  $('activityCount').textContent = `${state.events.length} evento${state.events.length === 1 ? '' : 's'}`;
  if (!state.events.length) {
    list.innerHTML = '<div class="empty-activity"><span>◷</span><b>Nenhuma atividade registrada</b><small>Os eventos reais aparecerão aqui.</small></div>';
    return;
  }
  list.innerHTML = state.events.map(e => `<div class="activity-item"><div class="activity-icon ${e.type}">${e.type === 'warning' ? '☂' : e.type === 'success' ? '✓' : '↗'}</div><div class="activity-text"><b>${e.title}</b><small>${e.detail}</small></div><span class="activity-time">${e.time}</span></div>`).join('');
}
function positionLabel() {
  if (state.position === 'recolhido') return 'Recolhido';
  if (state.position === 'estendido') return 'Estendido';
  return 'Aguardando ESP32';
}
function render() {
  const rainKnown = state.rain !== null;
  const rain = state.rain === true;
  const posKnown = state.position !== 'desconhecido';
  $('rainOverview').textContent = !rainKnown ? 'Aguardando leitura' : rain ? 'Chuva detectada' : 'Sem chuva';
  $('rainDescription').textContent = !rainKnown ? 'Sem dados do sensor' : rain ? 'Proteção necessária' : 'Sensor indica superfície seca';
  $('rainIndicator').className = 'state-indicator ' + (rain ? 'warning' : 'safe');
  $('sensorRain').textContent = !rainKnown ? 'Aguardando leitura' : rain ? 'Chuva detectada' : 'Sem chuva';
  $('sensorRainDot').className = 'state-indicator ' + (rain ? 'warning' : 'safe');
  $('sensorRainText').textContent = !rainKnown ? 'Aguardando ESP32' : rain ? 'Entrada digital em nível LOW' : 'Entrada digital em nível HIGH';
  $('clothesOverview').textContent = positionLabel();
  $('positionText').textContent = positionLabel();
  $('sensorClothes').textContent = positionLabel();
  $('positionDescription').textContent = !posKnown ? 'Estado ainda não recebido' : state.position === 'recolhido' ? 'Mecanismo recolhido' : 'Mecanismo estendido';
  $('clothesIndicator').className = 'state-indicator ' + (posKnown ? 'safe' : 'warning');
  $('sensorClothesDot').className = 'state-indicator ' + (posKnown ? 'safe' : 'warning');
  $('sensorClothesText').textContent = !posKnown ? 'Aguardando confirmação do ESP32' : 'Posição informada pelo firmware';
  $('positionProgress').style.width = state.position === 'recolhido' ? '0%' : state.position === 'estendido' ? '100%' : '0%';
  $('positionPercent').textContent = state.position === 'recolhido' ? '0%' : state.position === 'estendido' ? '100%' : '--';
  $('clothesVisual').classList.toggle('retracted', state.position === 'recolhido');
  $('visualCaption').textContent = !posKnown ? 'AGUARDANDO ESP32' : state.position === 'recolhido' ? 'VARAL RECOLHIDO' : 'VARAL ESTENDIDO';
  $('autoMode').checked = state.automatic;
  $('autoOption').classList.toggle('selected', state.automatic);
  $('manualOption').classList.toggle('selected', !state.automatic);
  $('automationStatus').textContent = state.automatic ? 'Modo automático selecionado' : 'Modo manual selecionado';
  $('automationDot').style.background = state.automatic ? '#35b487' : '#d7a04d';
  const manualEnabled = state.connected && !state.automatic;
  $('retractBtn').disabled = !manualEnabled || state.position === 'recolhido';
  $('extendBtn').disabled = !manualEnabled || state.position === 'estendido';
  $('sideConnection').textContent = state.connected ? 'ESP32 conectado' : state.connecting ? 'Conectando...' : 'ESP32 desconectado';
  $('connectionPill').className = 'connection-pill ' + (state.connected ? 'connected' : state.connecting ? 'connecting' : 'demo');
  $('connectionText').textContent = state.connected ? 'Conectado' : state.connecting ? 'Conectando' : 'Desconectado';
  $('demoBanner').style.display = state.connected ? 'none' : 'flex';
  $('lastUpdate').textContent = state.lastTelemetry || 'Aguardando dados';
  $('commandFeedback').textContent = state.connected ? (state.automatic ? 'Modo automático: o ESP32 controla o servo conforme o sensor de chuva.' : 'Modo manual: escolha recolher ou estender o varal.') : 'Conecte o ESP32 para habilitar os comandos físicos.';
}
function publish(topic, payload) {
  if (!state.client || !state.client.connected) {
    toast('ESP32 desconectado. Nenhum comando foi enviado.');
    return false;
  }
  if (!topic) {
    toast('Tópico MQTT não configurado.');
    return false;
  }
  state.client.publish(topic, String(payload), { qos: 0, retain: false }, err => {
    if (err) toast('Falha ao enviar comando MQTT.');
  });
  return true;
}
function requestPosition(position) {
  if (!state.connected) return toast('Conecte o ESP32 antes de enviar comandos.');
  if (state.automatic) return toast('Mude para o modo manual para controlar o varal.');
  if (publish($('topicCommand').value, position)) {
    $('commandFeedback').textContent = 'Comando enviado. Aguardando confirmação do ESP32...';
    logEvent('Comando enviado', position === 'recolhido' ? 'Solicitação para recolher o varal' : 'Solicitação para estender o varal');
  }
}
function setMode(automatic) {
  if (!state.connected) {
    toast('Conecte o ESP32 para alterar o modo de operação.');
    render();
    return;
  }
  if (publish($('topicMode').value, automatic ? 'automatico' : 'manual')) {
    state.automatic = automatic;
    render();
    logEvent('Modo solicitado', automatic ? 'Automático' : 'Manual');
  }
}
function subscribeTopics() {
  const topics = [
    $('topicTelemetry').value,
    $('topicStatus').value,
    $('topicClothesState').value,
    $('topicEvents').value,
    $('topicMode').value
  ].filter(Boolean);
  topics.forEach(topic => state.client.subscribe(topic));
}
function connectMQTT() {
  if (!window.mqtt) return toast('Biblioteca MQTT indisponível. Verifique a internet.');
  const host = $('brokerHost').value.trim();
  const port = $('brokerPort').value.trim();
  const protocol = $('brokerProtocol').value;
  const path = $('brokerPath').value.trim() || '/mqtt';
  if (!host || !port) return toast('Informe o servidor e a porta MQTT.');
  if (state.client) { try { state.client.end(true); } catch (e) {} }
  const url = `${protocol}://${host}:${port}${path.startsWith('/') ? path : '/' + path}`;
  state.connected = false;
  state.connecting = true;
  render();
  const options = { clientId: 'painel_varal_' + Math.random().toString(16).slice(2, 10), clean: true, connectTimeout: 10000, reconnectPeriod: 3000 };
  if ($('mqttUser').value) options.username = $('mqttUser').value;
  if ($('mqttPassword').value) options.password = $('mqttPassword').value;
  try {
    state.client = mqtt.connect(url, options);
    state.client.on('connect', () => {
      state.connected = true;
      state.connecting = false;
      subscribeTopics();
      render();
      logEvent('Conexão MQTT estabelecida', 'Painel conectado ao broker; aguardando telemetria do ESP32', 'success');
      toast('Conectado ao broker MQTT.');
    });
    state.client.on('message', (topic, message) => handleMessage(topic, message.toString()));
    state.client.on('error', err => {
      state.connected = false;
      state.connecting = false;
      render();
      logEvent('Falha na conexão MQTT', err.message || 'Erro de comunicação', 'warning');
    });
    state.client.on('close', () => {
      state.connected = false;
      state.connecting = false;
      render();
    });
    state.client.on('reconnect', () => { state.connecting = true; render(); });
  } catch (err) {
    state.connected = false;
    state.connecting = false;
    render();
    toast('Não foi possível iniciar a conexão MQTT.');
  }
}
function handleMessage(topic, payload) {
  if (topic === $('topicTelemetry').value) {
    let data;
    try { data = JSON.parse(payload); } catch (e) { return; }
    if (typeof data.chuva === 'boolean') {
      if (state.rain !== data.chuva) logEvent(data.chuva ? 'Chuva detectada' : 'Sensor sem chuva', 'Leitura recebida do GPIO 19', data.chuva ? 'warning' : 'success');
      state.rain = data.chuva;
    }
    if (typeof data.varal === 'string' && ['recolhido', 'estendido'].includes(data.varal)) state.position = data.varal;
    if (data.modo === 'automatico' || data.modo === 'manual') state.automatic = data.modo === 'automatico';
    state.lastTelemetry = now();
    render();
  } else if (topic === $('topicClothesState').value) {
    const value = payload.trim().toLowerCase();
    if (value === 'recolhido' || value === 'estendido') {
      state.position = value;
      render();
      logEvent('Estado do varal confirmado', value === 'recolhido' ? 'Varal recolhido' : 'Varal estendido', 'success');
    }
  } else if (topic === $('topicMode').value) {
    const value = payload.trim().toLowerCase();
    if (value === 'automatico' || value === 'manual') {
      state.automatic = value === 'automatico';
      render();
    }
  } else if (topic === $('topicStatus').value) {
    logEvent('Status do ESP32', payload, 'info');
  } else if (topic === $('topicEvents').value) {
    logEvent('Evento do ESP32', payload, 'info');
  }
}
$('retractBtn').addEventListener('click', () => requestPosition('recolhido'));
$('extendBtn').addEventListener('click', () => requestPosition('estendido'));
$('autoMode').addEventListener('change', e => setMode(e.target.checked));
$('autoOption').onclick = () => setMode(true);
$('manualOption').onclick = () => setMode(false);
$('connectBtn').onclick = connectMQTT;
$('disconnectBtn').onclick = () => {
  if (state.client) { state.client.end(true); state.client = null; }
  state.connected = false;
  state.connecting = false;
  render();
  toast('Painel desconectado do broker.');
};
$('bannerSettings').onclick = () => $('configuracoes').scrollIntoView({ behavior: 'smooth' });
$('openSettings').onclick = () => $('configuracoes').scrollIntoView({ behavior: 'smooth' });
$('clearHistory').onclick = () => { state.events = []; renderEvents(); toast('Registros limpos.'); };
$('saveTopicsBtn').onclick = () => {
  if (state.connected && state.client) {
    state.client.unsubscribe('#');
    subscribeTopics();
  }
  toast('Tópicos atualizados nesta sessão.');
};
$('saveDeviceBtn').onclick = () => {
  const initialMode = $('initialMode').value === 'auto';
  $('refreshRate').value = 5;
  setMode(initialMode);
};
document.querySelectorAll('.settings-tab').forEach(btn => btn.addEventListener('click', () => {
  document.querySelectorAll('.settings-tab').forEach(b => b.classList.remove('active'));
  document.querySelectorAll('.settings-content').forEach(c => c.classList.remove('active'));
  btn.classList.add('active');
  $(btn.dataset.tab).classList.add('active');
}));
$('menuToggle').onclick = () => $('sidebar').classList.toggle('open');
document.querySelectorAll('.nav-link').forEach(a => a.addEventListener('click', () => $('sidebar').classList.remove('open')));
function tickClock() { $('clock').textContent = now(); }
setInterval(tickClock, 1000);
tickClock();
render();
renderEvents();
logEvent('Painel iniciado', 'Aguardando conexão real com o ESP32', 'info');
