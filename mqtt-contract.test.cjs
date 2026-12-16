/* Execute: node --test tests/*.test.cjs. Sem rede nem comandos reais. */
const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const {EventEmitter}=require('node:events');
const root=path.resolve(__dirname,'..');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const fw=fs.readFileSync(path.join(root,'esp32_iot.ino'),'utf8');
function setup(){
 const nodes=new Map();
 function element(){
  const classes=new Set();
  return {value:'',textContent:'',disabled:false,checked:false,style:{},children:[],
    classList:{toggle:(name,on)=>on?classes.add(name):classes.delete(name),remove:name=>classes.delete(name),add:name=>classes.add(name)},
    attrs:{},setAttribute(k,v){this.attrs[k]=v},replaceChildren(){this.children=[]},append(...children){this.children.push(...children)},
    click(){if(!this.disabled) this.onclick?.()}};
 }
 for(const m of html.matchAll(/\bid="([^"]+)"/g)) nodes.set(m[1],element());
 const device=element();
 class Client extends EventEmitter {
  connected=false; subscriptions=[]; published=[];
  subscribe(topics,opts,cb){this.subscriptions.push(...topics);cb(null,topics.map(topic=>({topic,qos:0})));}
  publish(topic,value,opts,cb){this.published.push({topic,value,...opts});cb(null);}
  end(){this.connected=false;this.emit('close');}
  online(){this.connected=true;this.emit('connect');}
  data(topic,data,retain=false){this.emit('message',topic,Buffer.from(typeof data==='string'?data:JSON.stringify(data)),{retain});}
 }
 let clients=[],interval,clock=1000,options,url;
 class FakeDate extends Date { constructor(...args){super(...(args.length?args:[clock]));} static now(){return clock;} }
 const win={mqtt:{connect(u,o){url=u;options=o;const c=new Client();clients.push(c);return c;}}};
 const ctx=vm.createContext({window:win,document:{getElementById(id){assert.ok(nodes.has(id),'ID inexistente: '+id);return nodes.get(id)},querySelector:()=>device,querySelectorAll:()=>[],createElement:element,createTextNode:text=>({textContent:text})},crypto:require('node:crypto').webcrypto,Date:FakeDate,setInterval:fn=>{interval=fn}});
 for(const f of ['config.js','app.js']) vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'),ctx,{filename:f});
 return {nodes,$:id=>nodes.get(id),win,clients,get c(){return clients.at(-1)},get options(){return options},get url(){return url},topics:win.VARAL_CONFIG.topics,connect(){nodes.get('connect').onclick();clients.at(-1).online()},advance(ms){clock+=ms;interval()},telemetry(rain=false,position='estendido',mode='manual',retain=false){clients.at(-1).data(win.VARAL_CONFIG.topics.telemetry,{chuva:rain,varal:position,modo:mode},retain)}};
}
test('configuração corresponde às constantes reais e usa WSS MQTT 3.1.1',()=>{
 const s=setup();s.connect();
 const names={telemetry:'TELEMETRIA',status:'STATUS',state:'ESTADO',mode:'MODO',events:'EVENTOS',command:'COMANDO'};
 for(const [key,name] of Object.entries(names)) assert.equal(s.topics[key],fw.match(new RegExp('TOPIC_'+name+' = "([^"]+)"'))[1]);
 assert.equal(s.url,'wss://broker.hivemq.com:8884/mqtt');assert.equal(s.options.protocolVersion,4);
 assert.equal(s.options.queueQoSZero,false);
 assert.deepEqual([...s.c.subscriptions].sort(),[s.topics.telemetry,s.topics.status,s.topics.state,s.topics.mode,s.topics.events].sort());
 assert.equal(s.$('retractBtn').disabled,true);
 assert.equal(s.$('connection').textContent,'Aguardando ESP32');
});
test('mensagem retida e inválida não habilitam controles',()=>{
 const s=setup();s.connect();s.telemetry(false,'estendido','manual',true);
 s.c.data(s.topics.status,'online',true);s.c.data(s.topics.telemetry,'{"chuva":true}');
 assert.equal(s.$('retractBtn').disabled,true);
 assert.equal(s.$('rainOverview').textContent,'Aguardando sensor');
});
test('telemetria real atualiza chuva, modo e posição; comandos são texto simples',()=>{
 const s=setup();s.connect();s.telemetry(true);
 assert.equal(s.$('rainOverview').textContent,'Chuva detectada');assert.equal(s.$('clothesOverview').textContent,'Estendido');
 assert.equal(s.$('connection').textContent,'ESP32 conectado');
 assert.equal(s.$('retractBtn').disabled,false);
 s.$('retractBtn').click();
 assert.deepEqual(s.c.published.map(p=>[p.topic,p.value,p.qos,p.retain]),[[s.topics.command,'recolhido',0,false]]);
 assert.equal(s.$('clothesOverview').textContent,'Estendido');
 assert.equal(s.$('retractBtn').disabled,true);
 s.c.data(s.topics.state,'recolhido');
 assert.equal(s.$('clothesOverview').textContent,'Recolhido');
 s.$('extendBtn').click();s.telemetry(false,'estendido');
 assert.equal(s.c.published.at(-1).value,'estendido');
 assert.equal(s.$('clothesOverview').textContent,'Estendido');
});
test('modo só muda por telemetria, nunca por eco no tópico compartilhado',()=>{
 const s=setup();s.connect();s.telemetry(false);
 s.$('autoOption').click();
 assert.equal(s.c.published.at(-1).topic,s.topics.mode);assert.equal(s.c.published.at(-1).value,'automatico');
 s.c.data(s.topics.mode,'automatico');
 assert.equal(s.$('autoMode').checked,false);
 s.telemetry(false,'estendido','automatico');assert.equal(s.$('autoMode').checked,true);
 assert.equal(s.$('retractBtn').disabled,true);
 s.$('manualOption').click();s.telemetry(false,'estendido','manual');
 assert.equal(s.c.published.at(-1).value,'manual');assert.equal(s.$('retractBtn').disabled,false);
});
test('perda de telemetria e desconexão bloqueiam comandos; reconexão espera nova telemetria',()=>{
 const s=setup();s.connect();s.telemetry();s.advance(8100);
 assert.equal(s.$('connection').textContent,'Aguardando ESP32');assert.equal(s.$('retractBtn').disabled,true);
 s.$('retractBtn').click();assert.equal(s.c.published.length,0);
 s.telemetry();assert.equal(s.$('retractBtn').disabled,false);
 s.c.connected=false;s.c.emit('close');assert.equal(s.$('retractBtn').disabled,true);
 s.c.online();s.telemetry(false,'estendido','manual',true);assert.equal(s.$('retractBtn').disabled,true);
 s.telemetry();assert.equal(s.$('retractBtn').disabled,false);
 const old=s.c;s.$('disconnect').click();old.data(s.topics.telemetry,{chuva:false,varal:'estendido',modo:'manual'});
 assert.equal(s.$('connection').textContent,'Desconectado');
});
test('timeout informa ausência de confirmação sem falsear a posição',()=>{
 const s=setup();s.connect();s.telemetry();s.$('retractBtn').click();s.advance(2000);s.telemetry();s.advance(4600);
 assert.match(s.$('feedback').textContent,/Sem confirmação/);assert.equal(s.$('positionText').textContent,'Estendido');assert.equal(s.$('retractBtn').disabled,false);
});
test('eventos recebidos são tratados como texto, não HTML',()=>{
 const s=setup();s.connect();s.c.data(s.topics.events,'<img src=x onerror=alert(1)>');
 const line=s.$('historyList').children[0];assert.match(line.children[0].textContent,/<img/);
});
