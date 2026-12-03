(() => {
  const $ = (id) => document.getElementById(id);
  const state = { mode: "auto", position: "extended", rain: false, connected: false, client: null, demo: true, history: [], lastChange: "—" };
  let tempChart, humidityChart;
  const labels = [], temps = [], humidities = [];

  const timeNow = () => new Date().toLocaleTimeString("pt-BR", {hour:"2-digit", minute:"2-digit", second:"2-digit"});
  const fmt = (n) => Number(n).toLocaleString("pt-BR", {maximumFractionDigits:1});
  function log(message, type="info") {
    state.history.unshift({time:timeNow(), message, type});
    state.history = state.history.slice(0, 80);
    renderHistory();
  }
  function renderHistory() {
    const list = $("historyList");
    if (!state.history.length) { list.innerHTML = '<p class="muted">Nenhuma atividade registrada.</p>'; return; }
    list.innerHTML = state.history.map(item => `<div class="history-item"><span class="history-mark ${item.type}"></span><div><strong>${escapeHtml(item.message)}</strong><small>${item.time}</small></div></div>`).join("");
  }
  function escapeHtml(s) { return String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }
  function setConnection(connected, detail) {
    state.connected = connected;
    $("connectionBadge").textContent = connected ? "Conectado" : (state.demo ? "Demonstração" : "Desconectado");
    $("connectionBadge").className = "connection-badge " + (connected ? "online" : "");
    $("connectionDetail").textContent = detail;
    $("sideConnection").textContent = connected ? "ESP32 conectado" : (state.demo ? "Modo demonstração" : "Desconectado");
    $("modeBadge").textContent = state.demo ? "DEMONSTRAÇÃO" : (connected ? "CONECTADO" : "SEM CONEXÃO");
  }
  function updatePosition(position, source="Sistema") {
    if (!["extended","retracted","moving"].includes(position)) return;
    state.position = position;
    const extended = position === "extended";
    const label = position === "moving" ? "Em movimento" : extended ? "Estendido" : "Recolhido";
    $("clotheslineState").textContent = label;
    $("bigPosition").textContent = label;
    $("positionTag").textContent = label.toUpperCase();
    $("sceneCaption").textContent = "Varal " + label.toLowerCase();
    $("lineVisual").classList.toggle("retracted", !extended && position !== "moving");
    $("positionFill").style.width = extended ? "100%" : position === "moving" ? "50%" : "12%";
    $("positionChanged").textContent = timeNow();
    state.lastChange = timeNow();
    log(`Estado do varal: ${label} (${source})`, "state");
  }
  function updateSensors(data, source="Sensor") {
    const temperature = Number(data.temperature ?? data.temperatura);
    const humidity = Number(data.humidity ?? data.umidade);
    const rain = data.rain ?? data.chuva;
    if (Number.isFinite(temperature)) {
      $("temperature").textContent = fmt(temperature);
      $("sensorTemp").textContent = `${fmt(temperature)} °C`;
      $("chartTempValue").textContent = `${fmt(temperature)} °C`;
    }
    if (Number.isFinite(humidity)) {
      $("humidity").textContent = fmt(humidity);
      $("sensorHumidity").textContent = `${fmt(humidity)}%`;
      $("chartHumidityValue").textContent = `${fmt(humidity)}%`;
    }
    if (rain !== undefined) {
      state.rain = rain === true || rain === 1 || rain === "true" || rain === "chuva" || rain === "1";
      $("rainState").textContent = state.rain ? "Chuva detectada" : "Sem chuva";
      $("sensorRain").textContent = state.rain ? "Detectada" : "Não detectada";
    }
    $("lastUpdate").textContent = "Atualizado às " + timeNow();
    $("messageTime").textContent = timeNow();
    if (Number.isFinite(temperature) && Number.isFinite(humidity)) addChartPoint(temperature, humidity);
    if (rain !== undefined) {
      log(state.rain ? "Sensor detectou chuva" : "Sensor não detecta chuva", state.rain ? "warning" : "info");
      if (state.mode === "auto" && $("rainAutomation").checked && state.rain && state.position !== "retracted") sendCommand("retract", true);
      else if (state.mode === "auto" && $("extendAutomation").checked && !state.rain && state.position !== "extended") sendCommand("extend", true);
    }
  }
  function addChartPoint(t,h) {
    labels.push(timeNow()); temps.push(t); humidities.push(h);
    if (labels.length > 12) { labels.shift(); temps.shift(); humidities.shift(); }
    if (tempChart) { tempChart.data.labels = labels; tempChart.data.datasets[0].data = temps; tempChart.update("none"); }
    if (humidityChart) { humidityChart.data.labels = labels; humidityChart.data.datasets[0].data = humidities; humidityChart.update("none"); }
  }
  function sendCommand(command, automatic=false) {
    if (state.mode === "auto" && !automatic && !state.demo) {
      $("commandFeedback").textContent = "Altere para o modo manual para enviar comandos manuais.";
      return;
    }
    const payload = JSON.stringify({command, source: automatic ? "automation" : "web", timestamp: new Date().toISOString()});
    if (state.connected && state.client) {
      const topic = $("commandTopic").value.trim() || window.VARAL_CONFIG.topics.command;
      state.client.publish(topic, payload, {qos:1}, (err) => {
        if (err) { $("commandFeedback").textContent = "Falha ao enviar comando: " + err.message; log("Falha no envio do comando", "warning"); }
        else { $("commandFeedback").textContent = `Comando "${command === "retract" ? "recolher" : "estender"}" enviado ao ESP32.`; log(`Comando enviado: ${command}`, "command"); }
      });
    } else if (state.demo) {
      $("commandFeedback").textContent = `Demonstração: comando "${command === "retract" ? "recolher" : "estender"}" simulado.`;
      log(`Comando simulado: ${command === "retract" ? "recolher" : "estender"}`, "command");
      updatePosition(command === "retract" ? "retracted" : "extended", "demonstração");
    } else {
      $("commandFeedback").textContent = "Não foi possível enviar: conecte-se ao broker MQTT.";
      log("Comando não enviado: sem conexão MQTT", "warning");
    }
  }
  function setMode(mode) {
    state.mode = mode;
    $("autoMode").classList.toggle("selected", mode === "auto");
    $("manualMode").classList.toggle("selected", mode === "manual");
    $("modeValue").textContent = mode === "auto" ? "Automático" : "Manual";
    $("modeDescription").textContent = mode === "auto" ? "O sistema toma decisões com base na leitura do sensor de chuva." : "Você controla o varal pelos botões de comando.";
    $("automationState").textContent = mode === "auto" ? "Ativa" : "Pausada";
    document.querySelectorAll('[data-command]').forEach(b => b.disabled = mode !== "manual" && !state.demo);
    log(`Modo alterado para ${mode === "auto" ? "automático" : "manual"}`);
  }
  function connectMqtt() {
    const url = $("brokerUrl").value.trim();
    if (!url || !/^wss?:\/\//i.test(url)) { $("mqttFeedback").textContent = "Informe um endereço MQTT válido começando com ws:// ou wss://."; return; }
    if (!window.mqtt) { $("mqttFeedback").textContent = "Biblioteca MQTT.js não carregada. Verifique sua conexão com a internet."; return; }
    if (state.client) state.client.end(true);
    state.demo = false;
    $("mqttFeedback").textContent = "Conectando ao broker...";
    $("modeBadge").textContent = "CONECTANDO";
    try {
      const options = {reconnectPeriod: Number(window.VARAL_CONFIG.reconnectPeriod) || 3000, connectTimeout: 10000, clean: true};
      if ($("mqttUser").value.trim()) options.username = $("mqttUser").value.trim();
      if ($("mqttPassword").value) options.password = $("mqttPassword").value;
      state.client = mqtt.connect(url, options);
      state.client.on("connect", () => {
        setConnection(true, "Conectado ao broker MQTT. Aguardando mensagens do ESP32.");
        $("mqttFeedback").textContent = "Conexão estabelecida. Assinando tópico de sensores e estado.";
        state.client.subscribe([$ ("sensorTopic").value.trim(), $("stateTopic").value.trim()], {qos:1}, err => {
          if (err) $("mqttFeedback").textContent = "Conectado, mas não foi possível assinar os tópicos: " + err.message;
        });
        log("Conexão MQTT estabelecida", "state");
      });
      state.client.on("message", (topic, message) => {
        try {
          const data = JSON.parse(message.toString());
          if (topic === $("sensorTopic").value.trim()) updateSensors(data, "MQTT");
          if (topic === $("stateTopic").value.trim()) {
            if (data.position || data.estado) updatePosition(data.position || data.estado, "ESP32");
            if (data.mode) setMode(data.mode === "manual" ? "manual" : "auto");
          }
        } catch { log("Mensagem MQTT recebida em formato inválido", "warning"); }
      });
      state.client.on("reconnect", () => { $("mqttFeedback").textContent = "Reconectando ao broker..."; setConnection(false, "Tentando restabelecer a conexão."); });
      state.client.on("error", err => { $("mqttFeedback").textContent = "Erro MQTT: " + err.message; setConnection(false, "Erro na conexão MQTT."); });
      state.client.on("close", () => setConnection(false, "Conexão MQTT encerrada."));
    } catch (err) { $("mqttFeedback").textContent = "Não foi possível iniciar a conexão: " + err.message; }
  }
  function initCharts() {
    if (!window.Chart) return;
    const common = {responsive:true, maintainAspectRatio:false, plugins:{legend:{display:false}}, scales:{x:{grid:{display:false}, ticks:{maxTicksLimit:6}}, y:{beginAtZero:false, grid:{color:"rgba(20,60,40,.08)"}}}};
    tempChart = new Chart($("temperatureChart"), {type:"line", data:{labels:[],datasets:[{data:[],borderColor:"#258451",backgroundColor:"rgba(37,132,81,.12)",fill:true,tension:.35,pointRadius:2,borderWidth:2}]}, options:common});
    humidityChart = new Chart($("humidityChart"), {type:"line", data:{labels:[],datasets:[{data:[],borderColor:"#4a9bc4",backgroundColor:"rgba(74,155,196,.12)",fill:true,tension:.35,pointRadius:2,borderWidth:2}]}, options:common});
  }
  function showSection(id) {
    document.querySelectorAll(".page-section").forEach(s => s.classList.toggle("active", s.id === id));
    document.querySelectorAll("[data-section]").forEach(b => b.classList.toggle("active", b.dataset.section === id));
    window.scrollTo({top:0, behavior:"smooth"});
  }
  document.querySelectorAll("[data-section]").forEach(b => b.addEventListener("click", () => showSection(b.dataset.section)));
  document.querySelectorAll("[data-command]").forEach(b => b.addEventListener("click", () => sendCommand(b.dataset.command)));
  $("autoMode").addEventListener("click", () => setMode("auto"));
  $("manualMode").addEventListener("click", () => setMode("manual"));
  $("connectMqtt").addEventListener("click", connectMqtt);
  $("disconnectMqtt").addEventListener("click", () => {
    if (state.client) { state.client.end(true); state.client = null; }
    state.demo = false; setConnection(false, "Desconectado manualmente."); $("mqttFeedback").textContent = "Desconectado do broker."; log("Desconexão MQTT solicitada");
  });
  $("clearHistory").addEventListener("click", () => { state.history = []; renderHistory(); });
  $("rainAutomation").addEventListener("change", e => log(`Automação de chuva ${e.target.checked ? "ativada" : "desativada"}`));
  $("extendAutomation").addEventListener("change", e => log(`Extensão automática sem chuva ${e.target.checked ? "ativada" : "desativada"}`));

  initCharts();
  setConnection(false, "Dados simulados localmente. Nenhum hardware conectado.");
  setMode("auto");
  log("Dashboard iniciado em modo demonstração");
  updatePosition("extended", "demonstração");
  updateSensors({temperature:28.4, humidity:72, rain:false});
  // Simulação claramente identificada: atualiza apenas a interface, sem conexão física.
  setInterval(() => {
    if (!state.demo) return;
    const t = 26 + Math.random() * 5;
    const h = 60 + Math.random() * 20;
    updateSensors({temperature:t, humidity:h, rain:state.rain});
  }, 8000);
})();