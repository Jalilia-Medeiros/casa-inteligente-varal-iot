# Casa Inteligente — Varal IoT

**IFPA — Campus Bragança · Curso Técnico em Informática**

Versão 2.0.2 — logomarca centralizada e créditos em duas colunas (equipe e professor), mantendo a correção de integração MQTT baseada no commit
`609a9b463284d812b34300588295618dabc94ce7` do repositório original.
A interface azul e a organização das seções foram preservadas. O código
executado antes estava dentro de `index.html` e não utilizava `app.js`
nem `config.js`. Agora existe uma única implementação do painel.

## 1. Conexão e teste acadêmico

O ESP32 validado usa MQTT TCP, e o navegador usa MQTT sobre WebSocket seguro.
Os dois podem acessar o mesmo broker, com o mesmo conjunto de tópicos.

| Configuração | ESP32 | Painel web |
|---|---|---|
| Host | `broker.hivemq.com` | `broker.hivemq.com` |
| Transporte | MQTT TCP | WSS |
| Porta | 1883 | 8884 |
| Caminho | Não se aplica | `/mqtt` |
| Autenticação | Nenhuma | Usuário e senha vazios |
| Protocolo MQTT | 3.1.1 | 3.1.1 |

URL web: `wss://broker.hivemq.com:8884/mqtt`. O GitHub Pages usa HTTPS,
portanto não substitua WSS por WS inseguro. Os valores constam em
`config.js` e podem ser alterados no painel antes da conexão.

**Uso exclusivamente para ensaio acadêmico temporário:** o broker público é
compartilhado, sem autenticação nem isolamento. Terceiros podem enviar
comandos e forjar telemetria. Não publique dados privados, não deixe o
mecanismo operando sozinho e não use esta configuração em produção.
Para operação contínua, migre o ESP32 e o painel para um broker privado com
autenticação, TLS e permissões por tópico. Não coloque credenciais privadas
no JavaScript ou no repositório. Consulte
[HiveMQ Public Broker](https://www.hivemq.com/mqtt/public-mqtt-broker/) e
[configuração de conexão](https://www.mqtt-dashboard.com/).

## 2. Contrato MQTT extraído do código real da placa

| Tópico | Sentido | Payload |
|---|---|---|
| `casa/varal/telemetria` | ESP32 → site | `{"chuva":true,"varal":"recolhido","modo":"manual"}` |
| `casa/varal/status` | ESP32 → site | `online` |
| `casa/varal/estado` | ESP32 → site | `recolhido` ou `estendido` |
| `casa/varal/comando` | site → ESP32 | `recolhido` ou `estendido` |
| `casa/varal/modo` | bidirecional | `manual` ou `automatico` |
| `casa/varal/eventos` | ESP32 → site | Texto livre |
 
O firmware declara `casa/varal/sensores`, mas não publica nesse tópico.
O site recebe `casa/varal/telemetria` a cada 2 segundos e interpreta os três
campos reais: `chuva` (booleano), `varal` e `modo`. Nunca envia
`extend`, `retract`, `auto` ou objetos JSON como comandos.
 
### Modo, confirmação e disponibilidade

- A conexão com o broker não significa que o ESP32 está online.
- A telemetria periódica não retida comprova atividade, e o tempo limite é
  de 8 segundos. Sem telemetria nova, o painel desabilita o acionamento e
  apresenta os dados como indisponíveis. Mensagens retidas isoladas não
  habilitam o controle.
- O modo só é confirmado pelo campo `modo` da telemetria, pois o tópico de
  modo é o mesmo que recebe comandos e pode produzir eco no próprio site.
- Os botões manuais só ficam disponíveis no modo manual confirmado.
- A posição apresentada muda apenas pelas informações do firmware;
  não há leitura de posição física independente neste circuito.
- Comandos são enviados com QoS 0 e `retain: false`; nada é enfileirado
  offline. Aguardar confirmação por até 6,5 segundos; o painel não
  reenvia comandos físicos automaticamente.
- O próprio firmware lê o sensor e controla o servo no modo automático.
- O firmware não configura Last Will; o painel detecta a ausência de
  telemetria mesmo que um antigo status `online` esteja retido.

## 3. Testar localmente

Na raiz da pasta extraída:

```bash
python -m http.server 8000
```

Abra <http://localhost:8000> (não abra o HTML como arquivo local).
Alternativamente, use a extensão Live Server do VS Code.
A internet é necessária para carregar MQTT.js 5.10.4 (CDN) e conectar ao
broker. O painel pode ser utilizado em computadores e celulares.

1. Ligue a ESP32 com o firmware já validado. Abra o Monitor Serial (115200).
2. Verifique se a placa está conectada ao Wi-Fi e ao MQTT.
3. Abra o painel e role até **Configurações do dispositivo**.
4. Confira os padrões e clique **Conectar ao MQTT**.
5. A conexão MQTT deve ocorrer primeiro. Após a primeira telemetria ao
   vivo, deve aparecer **ESP32 conectado**, com chuva, posição e modo.
6. Em modo manual, use os botões e confira a confirmação da placa.
   Teste o servo sem carga e em ambiente supervisionado.
7. Selecione automático e aguarde **Automático confirmado pelo ESP32**.
   Nesse modo, o próprio sketch reage ao sensor.
8. Desligue o ESP32: o painel deve bloquear comandos em até 8 segundos.
   Religue e observe a atualização/reconexão.

Não é necessário regravar a placa para usar o site corrigido se ela já
executa o sketch do commit indicado. A cópia de `esp32_iot.ino` mantém a
lógica original; somente o nome e a senha do Wi-Fi foram trocados por
placeholders para não redistribuir credenciais. Se precisar recompilar,
preencha localmente e não faça commit das credenciais.

### Diagnóstico
- **Falha MQTT:** confirme o hostname, a porta 8884, WSS, caminho /mqtt
  e disponibilidade da rede (redes institucionais podem bloquear portas).
- **Aguardando ESP32:** confira no Monitor Serial a conexão da placa;
  verifique se o tópico publicado é `casa/varal/telemetria`.
- **Modo pendente:** confirme o valor `manual` ou `automatico` na
  próxima telemetria.
- **Sem confirmação do comando:** confira o modo manual, alimentação do
  servo e o recebimento no firmware. Não altere os ângulos validados.
- **Broker público indisponível:** não tente substituir somente o
  endereço no site; a placa precisa usar o mesmo broker.

## 4. Publicação no GitHub Pages

Repositório de destino:
<https://github.com/Jalilia-Medeiros/casa-inteligente-varal-iot>.

1. Extraia este ZIP. Os arquivos estão na raiz do pacote.
2. Faça backup das alterações atuais e copie os arquivos/pastas do pacote
   para a raiz do repositório local, incluindo `.github/workflows/static.yml`
   e `assets/`. Preserve outras alterações feitas depois do commit base.
3. Revise o diff e publique na branch `main`.

```bash
git status
git add index.html style.css app.js config.js assets/ README.md esp32_iot.ino tests/ .github/workflows/static.yml .gitignore
git diff --cached
git commit -m "Corrige contrato MQTT do painel Varal IoT"
git push origin main
```

4. Em **Settings → Pages → Build and deployment → Source**, selecione
   **GitHub Actions** (se ainda não estiver selecionado).
5. Abra a aba **Actions**, aguarde o workflow **Deploy static content to Pages**
   terminar e acesse a URL exibida no deployment. O endereço esperado para
   esse repositório é <https://jalilia-medeiros.github.io/casa-inteligente-varal-iot/>.
6. Recarregue o site após publicar e repita o roteiro da seção 3.

O workflow valida o contrato MQTT com Node.js, cria um artefato apenas com
os arquivos públicos do painel e publica no GitHub Pages. Firmware,
testes e documentação não fazem parte do artefato hospedado.

## 5. Validação automatizada (sem hardware e sem rede)

```bash
node --test tests/*.test.cjs
```

Os testes utilizam um cliente MQTT simulado, sem publicar no broker real:
contrato de tópicos comparado às constantes do sketch; assinatura, formato
de comando, confirmação de posição e modo, mensagem retida, estado
offline, reconexão, timeout e tratamento seguro de mensagens de eventos.
O teste físico final deve ser feito com a placa supervisionada.

## 6. Circuito e equipe

- ESP32 Dev Module; sensor de chuva digital DO no GPIO 19; sensor LOW =
  molhado e HIGH = seco. Servo no GPIO 18 com fonte 5 V adequada e GND
  comum. No firmware validado: recolhido = 0°; estendido = 90°.
- Bibliotecas Arduino: ESP32Servo e PubSubClient.
- Professor: Marcus Vinicius Brito.
- Equipe:
  - Anna Raquel Dantas Xavier
  - Jalilia Medeiros Costa
  - Elyelda Quadros Aviz
  - Marya Luiza Silva da Silva
  - Nicole Reis de Assis
- Identidade visual: logomarca do IFPA Campus Bragança, reutilizada do projeto original e incluída localmente em `assets/logo-ifpa.png`.

**Segurança do repositório:** dados de Wi-Fi estavam preenchidos no sketch
público. Esta versão não os inclui. A remoção de um arquivo do commit
atual não apaga seu histórico. Troque a senha exposta e, se necessário,
remova as credenciais do histórico seguindo os procedimentos do GitHub.
