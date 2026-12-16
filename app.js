/* Casa Inteligente — Varal IoT | IFPA Campus Bragança
   MQTT 3.1.1: contrato exatamente igual ao esp32_iot.ino. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const cfg = window.VARAL_CONFIG;
  const topicFields = { telemetry:'sensorTopic', command:'commandTopic', state:'stateTopic',
    mode:'modeTopic', status:'statusTopic', events:'eventsTopic' };
  const connectionFields = ['broker','port','path','clientId','username','password', ...Object.values(topicFields)];
  const positionValues = ['recolhido','estendido'];
  const modeValues = ['manual','automatico'];
  const state = {
    client:null, topics:null, brokerReady:false, phase:'Desconectado',
    rain:null, position:null, mode:null, lastLive:0, lastTelemetry:null,
    pending:null, notice:'', events:[], readings:[]
  };
  const label = value => ({ recolhido:'Recolhido', estendido:'Estendido', manual:'Manual', automatico:'Automático' }[value] || 'Aguardando ESP32');
  const time = () => new Date().toLocaleTimeString('pt-BR');
  const brokerConnected = () => !!(state.client && state.client.connected && state.brokerReady);
  const deviceOnline = () => brokerConnected() && state.lastLive > 0 && Date.now()-state.lastLive < cfg.telemetryTimeout;
  const setText = (id, text) => { $(id).textContent = text; };
  function renderList(id, rows, emptyTitle, emptyDescription) {
    const list = $(id);
    list.replaceChildren();
    if (!rows.length) {
      const b = document.createElement('b'); b.textContent = emptyTitle;
      list.append(b, document.createTextNode(emptyDescription));
      return;
    }
    for (const row of rows) {
      const line = document.createElement('div'); line.className = 'history-entry';
      const message = document.createElement('span'); message.textContent = row.message;
      const stamp = document.createElement('small'); stamp.textContent = row.time;
      line.append(message, stamp); list.append(line);
    }
  }
  function log(message) {
    state.events.unshift({message:String(message).slice(0,350), time:time()});
    state.events.length = Math.min(state.events.length, 30);
    setText('eventCount', state.events.length + (state.events.length === 1 ? ' evento' : ' eventos'));
    renderList('historyList',state.events,'Nenhuma atividade registrada','Os eventos e comandos aparecerão aqui.');
  }
  function addReading(rain) {
    state.readings.unshift({message:rain?'Chuva detectada':'Sem chuva', time:time()});
    state.readings.length = Math.min(state.readings.length,30);
    renderList('readingHistory',state.readings,'Monitoramento de chuva','As alterações recebidas do ESP32 aparecerão nesta área.');
  }
  function render() {
    const online = deviceOnline(), broker = brokerConnected();
    const knownRain = online && state.rain !== null;
    const pos = online ? state.position : null;
    const mode = online ? state.mode : null;
    const rainText = knownRain ? (state.rain?'Chuva detectada':'Sem chuva') : 'Aguardando sensor';
    const pct = pos === 'estendido' ? 100 : 0;
    setText('rainOverview',rainText); setText('rainSensor',rainText);
    setText('rainDescription',knownRain?(state.rain?'Entrada digital em nível LOW':'Entrada digital em nível HIGH'):'Sem leitura atual do ESP32');
    setText('rainIndicator',knownRain?(state.rain?'● Atenção':'● Seguro'):'● Sem dados');
    $('rainIndicator').style.color = !knownRain?'#9ba7b2':state.rain?'#c85b52':'#319d79';
    $('rainBar').style.width = knownRain?(state.rain?'90%':'12%'):'0%';
    $('rainBar').style.background = state.rain?'#d87970':'#6da5cc';
    for(const id of ['clothesOverview','positionText','motorSensor']) setText(id,label(pos));
    setText('positionDescription',!pos?'Estado ainda não recebido':pos==='estendido'?'Roupas expostas':'Roupas protegidas');
    setText('positionPercent',pos?pct+'%':'—');
    $('positionProgress').style.width = pct+'%'; $('motorBar').style.width = pct+'%';
    $('clothesVisual').classList.toggle('retracted',pos==='recolhido');
    $('clothesVisual').classList.toggle('unknown',!pos);
    setText('visualCaption',!pos?'AGUARDANDO ESP32':pos==='estendido'?'VARAL ESTENDIDO':'VARAL RECOLHIDO');
    for(const id of ['rainStatus','motorStatus']) {
      setText(id,online?'● ATIVO':'● SEM SINAL'); $(id).classList.toggle('inactive',!online);
    }
    $('autoMode').checked = mode === 'automatico';
    const modeEnabled = online && !!mode && !state.pending;
    $('autoMode').disabled = !modeEnabled;
    for (const [id,value] of [['autoOption','automatico'],['manualOption','manual']]) {
      $(id).classList.toggle('selected',mode===value);
      $(id).setAttribute('aria-disabled',String(!modeEnabled));
      $(id).setAttribute('aria-pressed',String(mode===value));
    }
    setText('automationStatus',state.pending?.kind==='mode'?'● Aguardando confirmação na telemetria...':mode?'● '+label(mode)+' confirmado pelo ESP32':'● Aguardando estado do ESP32');
    const manual = online && mode==='manual' && !!pos && !state.pending;
    $('extendBtn').disabled=!manual || pos==='estendido';
    $('retractBtn').disabled=!manual || pos==='recolhido';
    const status = online?'ESP32 conectado':broker?'Aguardando ESP32':state.phase;
    setText('connection',status); setText('sideConnection',status);
    $('connection').style.background=online?'#eaf6ef':'#fff6e8';
    $('connection').style.color=online?'#36936f':'#b58239';
    document.querySelector('.device').classList.toggle('online',online);
    $('demoBanner').style.display=online?'none':'flex';
    setText('bannerTitle',broker?'Broker conectado · ESP32 sem sinal':state.phase);
    setText('bannerText',broker?'Aguardando telemetria nova do ESP32. Os comandos ficam desabilitados até receber dados válidos.':'Conecte ao broker MQTT nas configurações. Teste acadêmico temporário.');
    setText('lastUpdate',state.lastTelemetry?state.lastTelemetry+(online?'':' (desatualizado)'):'Aguardando dados');
    const defaultFeedback = online?(mode==='automatico'?'Modo automático: o firmware controla o varal pelo sensor de chuva.':'Modo manual: escolha recolher ou estender o varal.'):'Conecte ao broker e aguarde telemetria nova do ESP32 para habilitar o controle.';
    setText('feedback',state.pending?'Comando enviado. Aguardando confirmação do ESP32...':state.notice || defaultFeedback);
    for (const id of connectionFields) $(id).disabled = !!state.client;
    $('connect').disabled = !!state.client;
    $('disconnect').disabled = !state.client;
  }
  function clearLive(reason='') {
    state.lastLive=0; state.rain=null; state.position=null; state.mode=null;
    state.pending=null; state.notice=reason; render();
  }
  function completePending() {
    const p=state.pending;
    if (!p) return;
    const actual=p.kind==='mode'?state.mode:state.position;
    if (actual===p.value) {
      state.pending=null;
      state.notice=(p.kind==='mode'?'Modo confirmado: ':'Estado informado pelo ESP32: ')+label(p.value)+'.';
      log(state.notice);
    }
  }
  function handleMessage(topic, bytes, packet={}) {
    const t=state.topics;
    if (!t) return;
    const raw=bytes.toString().trim();
    if (topic===t.telemetry) {
      let data;
      try { data=JSON.parse(raw); } catch { return; }
      if (!data || typeof data.chuva!=='boolean' || !positionValues.includes(data.varal) || !modeValues.includes(data.modo)) return;
      // Uma mensagem retida pode ser antiga; só telemetria ao vivo comprova atividade.
      if (packet.retain) return;
      const wasOnline=deviceOnline();
      if (!wasOnline) {
        state.notice='';
        log('Telemetria ao vivo do ESP32 recebida.');
      }
      if (state.rain!==data.chuva) {
        addReading(data.chuva); log(data.chuva?'Sensor confirmou chuva.':'Sensor confirmou tempo seco.');
      }
      if (state.position!==data.varal) log('Varal: '+label(data.varal)+'.');
      if (state.mode!==data.modo) log('Modo do ESP32: '+label(data.modo)+'.');
      state.rain=data.chuva; state.position=data.varal; state.mode=data.modo;
      state.lastLive=Date.now(); state.lastTelemetry=time();
      completePending(); render();
    } else if (topic===t.state) {
      // Estado é texto simples; ignore mensagens retidas de sessões antigas.
      if (!packet.retain && deviceOnline() && positionValues.includes(raw)) {
        if (state.position!==raw) log('Estado informado: '+label(raw)+'.');
        state.position=raw; completePending(); render();
      }
    } else if (topic===t.mode) {
      // O mesmo tópico recebe comando e estado. O eco da própria publicação
      // NÃO é confirmação. Somente a telemetria informa o modo aplicado.
      return;
    } else if (topic===t.status) {
      if (!packet.retain && raw==='offline') {
        clearLive('ESP32 informou estado offline.'); log('ESP32 informou estado offline.');
      } else if (raw==='online' && !packet.retain) log('Status do ESP32: online; aguardando telemetria.');
    } else if (topic===t.events && !packet.retain && raw) {
      log('ESP32: '+raw);
    }
  }
  function send(kind,value) {
    if (!deviceOnline() || !state.mode || state.pending) {
      state.notice='Aguarde a comunicação e a confirmação do ESP32.'; render(); return;
    }
    if (kind==='position' && (state.mode!=='manual' || value===state.position)) return;
    if (kind==='mode' && value===state.mode) { render(); return; }
    const current=state.client, pending={kind,value,deadline:Date.now()+cfg.commandTimeout};
    state.pending=pending; state.notice=''; render();
    // Sem JSON, sem retain, sem fila offline: os valores são os literais do firmware.
    try {
      current.publish(kind==='mode'?state.topics.mode:state.topics.command,value,{qos:0,retain:false}, error=>{
        if (current!==state.client) return;
        if (error && state.pending===pending) {
          state.pending=null; state.notice='Falha ao enviar: '+error.message; log(state.notice); render();
        }
      });
      log('Solicitação MQTT: '+label(value)+'.');
    } catch(error) {
      state.pending=null; state.notice='Falha ao enviar: '+error.message; log(state.notice); render();
    }
  }
  function getSettings() {
    const host=$('broker').value.trim(), port=Number($('port').value), path=$('path').value.trim();
    if (!/^[A-Za-z0-9.-]+$/.test(host) || !Number.isInteger(port) || port<1 || port>65535 || !/^\/[^\s?#]*$/.test(path)) {
      throw new Error('Informe hostname sem protocolo, porta válida e caminho iniciado por /.');
    }
    const topics=Object.fromEntries(Object.entries(topicFields).map(([key,id])=>[key,$(id).value.trim()]));
    if(Object.values(topics).some(t=>!t || /[+#\x00]/.test(t)) || new Set(Object.values(topics)).size!==6) {
      throw new Error('Informe seis tópicos MQTT distintos, sem curingas (+ ou #).');
    }
    const prefix=($('clientId').value.trim()||cfg.clientId).replace(/[^a-zA-Z0-9_-]/g,'').slice(0,12)||'VARAL-WEB';
    const suffix=Array.from(crypto.getRandomValues(new Uint8Array(5)),b=>b.toString(16).padStart(2,'0')).join('');
    return {url:'wss://'+host+':'+port+path, topics, options:{
      clientId:prefix+'-'+suffix, username:$('username').value||undefined,
      password:$('password').value||undefined, protocolVersion:4, clean:true,
      connectTimeout:cfg.connectTimeout,reconnectPeriod:cfg.reconnectPeriod,
      keepalive:30,queueQoSZero:false,resubscribe:false
    }};
  }
  function connect() {
    if (state.client) return;
    if (!window.mqtt || typeof window.mqtt.connect!=='function') {
      state.phase='Biblioteca MQTT indisponível'; state.notice='Não foi possível carregar MQTT.js. Verifique a internet e recarregue o painel.'; render(); return;
    }
    let settings;
    try { settings=getSettings(); } catch(e) { state.notice=e.message; render(); return; }
    state.phase='Conectando ao broker...'; state.topics=settings.topics;
    state.brokerReady=false; state.lastTelemetry=null; clearLive();
    let current;
    try {
      current=window.mqtt.connect(settings.url,settings.options);
      state.client=current; render();
      const active=()=>state.client===current;
      current.on('connect',()=>{
        if(!active()) return;
        state.phase='Assinando tópicos...'; state.brokerReady=false; clearLive();
        const subs=['telemetry','status','state','mode','events'].map(k=>settings.topics[k]);
        current.subscribe(subs,{qos:0},(error,granted)=>{
          if(!active() || !current.connected) return;
          if(error || !granted || granted.length!==subs.length || granted.some(s=>s.qos>=128)) {
            state.phase='Falha na assinatura MQTT'; state.notice='Conectou ao broker, mas os tópicos não foram autorizados. Desconecte e confira a configuração.'; render(); return;
          }
          state.brokerReady=true; state.phase='Broker conectado';
          log('Broker conectado. Tópicos assinados; aguardando ESP32.'); render();
        });
      });
      current.on('message',(topic,bytes,packet)=>{if(active()) handleMessage(topic,bytes,packet);});
      const lost = phase => { if(!active()) return; state.phase=phase; state.brokerReady=false; clearLive(); };
      current.on('reconnect',()=>lost('Reconectando ao broker...'));
      current.on('offline',()=>lost('Broker offline'));
      current.on('close',()=>lost('Broker desconectado'));
      current.on('error',error=>{
        if(!active()) return;
        state.phase='Falha MQTT'; state.brokerReady=false;
        clearLive('Falha MQTT: '+error.message+'. Confira host, WSS, porta, caminho e rede.');
        log('Falha MQTT: '+error.message);
      });
    } catch(error) {
      state.client=null; state.topics=null; state.phase='Falha MQTT'; clearLive(error.message);
    }
  }
  function disconnect() {
    const old=state.client;
    state.client=null; state.topics=null; state.brokerReady=false; state.phase='Desconectado';
    if(old) old.end(true);
    clearLive('Painel desconectado do broker. Nenhum comando será enviado.');
    log('Painel desconectado do broker.');
  }
  $('broker').value=cfg.brokerHost; $('port').value=cfg.brokerPort; $('path').value=cfg.brokerPath; $('clientId').value=cfg.clientId;
  for(const [key,id] of Object.entries(topicFields)) $(id).value=cfg.topics[key];
  $('extendBtn').onclick=()=>send('position','estendido');
  $('retractBtn').onclick=()=>send('position','recolhido');
  $('autoMode').onchange=e=>send('mode',e.target.checked?'automatico':'manual');
  $('autoOption').onclick=()=>send('mode','automatico');
  $('manualOption').onclick=()=>send('mode','manual');
  for(const id of ['autoOption','manualOption']) $(id).onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();$(id).click();}};
  $('connect').onclick=connect; $('disconnect').onclick=disconnect;
  $('menuToggle').onclick=()=>$('sidebar').classList.toggle('open');
  document.querySelectorAll('.nav a').forEach(a=>a.onclick=()=>{
    $('sidebar').classList.remove('open'); document.querySelectorAll('.nav a').forEach(x=>x.classList.remove('active')); a.classList.add('active');
  });
  $('clearHistory').onclick=()=>{
    state.events=[]; state.readings=[]; setText('eventCount','0 eventos');
    renderList('historyList',[],'Nenhuma atividade registrada','Os eventos e comandos aparecerão aqui.');
    renderList('readingHistory',[],'Monitoramento de chuva','As alterações recebidas do ESP32 aparecerão nesta área.');
  };
  setText('clock',time()); render();
  setInterval(()=>{
    setText('clock',time());
    if(state.lastLive && Date.now()-state.lastLive>=cfg.telemetryTimeout) {
      log('ESP32 sem telemetria recente. Comandos bloqueados.'); clearLive('ESP32 sem sinal; aguarde a próxima telemetria.');
    } else if(state.pending && Date.now()>=state.pending.deadline){
      const p=state.pending; state.pending=null; state.notice='Sem confirmação do ESP32 para '+label(p.value)+'. Verifique a placa e tente novamente.'; log(state.notice); render();
    }
  },500);
})();
