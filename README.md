# Casa Inteligente — Varal IoT

Dashboard web responsivo para o projeto acadêmico **Casa Inteligente — Varal IoT**, do IFPA Campus Bragança, turma INFORMÁTICA 2025.

## Funcionalidades

- Painel com temperatura, umidade, detecção de chuva, posição do varal e conexão.
- Controle manual e automático com comandos MQTT.
- Gráficos de temperatura e umidade.
- Histórico de eventos da sessão.
- Configuração de broker e tópicos MQTT.
- Modo demonstração identificado, com dados simulados localmente.

> **Importante:** o modo demonstração não representa leituras reais nem controla um ESP32. Para usar hardware, configure um broker MQTT com WebSocket e adapte o firmware aos tópicos e ao formato de mensagens deste README.

## Tecnologias

- HTML5: estrutura semântica.
- CSS3: layout responsivo para computador e celular.
- JavaScript: navegação, estados, histórico e integração.
- MQTT.js: cliente MQTT para navegador via WebSocket.
- Chart.js: gráficos de monitoramento.

As bibliotecas MQTT.js e Chart.js são carregadas por CDN no `index.html`; é necessária conexão com a internet para carregá-las.

## Estrutura

```text
casa-inteligente-varal-iot/
├── index.html
├── style.css
├── app.js
├── config.js
├── README.md
└── assets/
    ├── logo-ifpa.png
    └── favicon.svg
```

O arquivo `logo-ifpa.png` é reservado para a logomarca oficial. Substitua pelo arquivo autorizado do campus. Até isso ser feito, o cabeçalho usa uma marca tipográfica provisória “IFPA”.

## Como executar

1. Baixe ou clone o repositório.
2. Abra `index.html` em um navegador. Para uma experiência local mais consistente, use uma extensão de servidor estático do editor (por exemplo, Live Server).
3. O dashboard inicia em **modo demonstração**, sem conexão com hardware.
4. Para conectar ao ESP32, configure um broker MQTT que ofereça WebSocket. Em hospedagem HTTPS, prefira `wss://`.

## Publicação no GitHub Pages

1. Crie um repositório chamado `casa-inteligente-varal-iot`.
2. Envie todos os arquivos e a pasta `assets`.
3. No GitHub, abra **Settings → Pages**.
4. Em **Build and deployment**, selecione **Deploy from a branch**.
5. Selecione a branch `main` e a pasta `/ (root)`; salve.
6. Aguarde a publicação. O endereço será semelhante a `https://SEU-USUARIO.github.io/casa-inteligente-varal-iot/`.

## Configuração MQTT

Na seção **Configurações**, informe:
- URL WebSocket do broker, por exemplo `wss://SEU-BROKER:PORTA/mqtt`.
- Usuário e senha, se exigidos.
- Tópico de sensores: `casa/varal/sensores`.
- Tópico de comandos: `casa/varal/comando`.
- Tópico de estado: `casa/varal/estado`.

Não publique credenciais privadas em repositórios públicos. Para um trabalho acadêmico, prefira credenciais de teste com permissões limitadas.

### Formato esperado das mensagens

Sensores — publicar em `casa/varal/sensores`:

```json
{
  "temperature": 28.4,
  "humidity": 72,
  "rain": false
}
```

Estado — publicar em `casa/varal/estado`:

```json
{
  "position": "extended",
  "mode": "auto"
}
```

Valores aceitos para `position`: `extended`, `retracted` ou `moving`. Para chuva, envie `true` ou `false` em `rain`.

Comandos — o dashboard publica em `casa/varal/comando`:

```json
{
  "command": "retract",
  "source": "web",
  "timestamp": "2026-12-03T12:00:00.000Z"
}
```

`command` pode ser `retract` ou `extend`. O firmware do ESP32 deve validar o comando, aplicar as regras de segurança, acionar o mecanismo e publicar o estado real de volta em `casa/varal/estado`.

### Observações de integração

- O navegador não substitui a lógica de segurança do firmware.
- A automação no dashboard envia comandos com base nas mensagens recebidas, mas o ESP32 também deve validar as condições localmente.
- O status de posição deve refletir o retorno do dispositivo, não apenas o comando enviado.
- GitHub Pages hospeda arquivos estáticos; não fornece broker MQTT.

## Personalização pendente

- Substituir a marca provisória pela logomarca oficial do IFPA Campus Bragança.
- Inserir os nomes dos integrantes e do(a) professor(a).
- Atualizar os links do repositório e da documentação.
- Ajustar os tópicos e o formato das mensagens ao firmware real.
