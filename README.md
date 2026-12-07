# Casa Inteligente — Varal IoT

Pacote atualizado para o circuito informado: ESP32, sensor de chuva digital no GPIO 19 e servo motor no GPIO 18. Os LEDs não fazem parte desta versão.

## O que está incluído

- `index.html`, `style.css` e `app.js`: painel web com a identidade visual azul original preservada.
- `firmware_esp32_varal.ino`: firmware para ESP32, sensor de chuva, servo e comunicação MQTT.
- O painel não gera leituras falsas. Sem conexão com o ESP32, mostra que está desconectado e mantém os comandos físicos desabilitados.
- O painel mostra chuva e estado do varal recebidos do ESP32. Temperatura e umidade ficam indisponíveis porque o circuito informado não inclui DHT22.

## Ligações consideradas

| Componente | Ligação |
|---|---|
| Sensor VCC | 3V3 da ESP32 |
| Sensor GND | GND da ESP32 |
| Sensor DO | GPIO 19 |
| Servo sinal (laranja) | GPIO 18 |
| Servo positivo (vermelho) | Fonte regulada 5V |
| Servo negativo (marrom) | GND comum com a ESP32 |

A lógica do sensor segue o sketch enviado: `LOW` significa chuva e `HIGH` significa sem chuva. Se o módulo estiver ajustado ao contrário, a lógica precisará ser invertida.

## Preparar o firmware

1. Abra `firmware_esp32_varal.ino` na Arduino IDE.
2. Instale as bibliotecas `ESP32Servo` e `PubSubClient`.
3. No início do arquivo, substitua `COLOQUE_O_NOME_DO_WIFI` e `COLOQUE_A_SENHA_DO_WIFI` pelos dados da rede Wi-Fi usada na apresentação.
4. Selecione a placa ESP32 correta e envie o firmware.
5. Abra o Monitor Serial em 115200 baud para conferir Wi-Fi e MQTT.

O ESP32 conecta ao broker `broker.hivemq.com` pela porta MQTT TCP 1883. No painel web, mantenha `broker.hivemq.com`, porta WebSocket `8884`, protocolo `WSS` e caminho `/mqtt`. O navegador e o ESP32 usam transportes diferentes, mas publicam/recebem os mesmos tópicos.

## Tópicos MQTT

| Finalidade | Tópico |
|---|---|
| Telemetria JSON | `ifpa/varal/telemetria` |
| Status | `ifpa/varal/status` |
| Comando do varal | `ifpa/varal/comando` |
| Estado do varal | `ifpa/varal/estado` |
| Modo automático/manual | `ifpa/varal/modo` |
| Eventos | `ifpa/varal/eventos` |

A telemetria contém `chuva`, `varal` e `modo`. Não contém temperatura/umidade porque esses sensores não aparecem na lista de ligações enviada.

## Comportamento

- **Automático:** o ESP32 lê o sensor. `LOW` recolhe o servo para 90°; `HIGH` estende para 0°, conforme o sketch original enviado.
- **Manual:** os botões do painel enviam `recolhido` ou `estendido`; o ESP32 só executa esses comandos quando está no modo manual.
- O painel só altera a posição exibida quando recebe confirmação pelo tópico de estado/telemetria.

## Limitações e teste físico

Este pacote foi preparado a partir das fotos, ligações e sketch enviados, mas não foi possível compilar na placa nem testar o mecanismo físico nesta conversa. Antes de acoplar o mecanismo, teste o servo sem carga e confirme que os ângulos 0° e 90° correspondem ao movimento desejado e que o varal não força o servo no fim do curso. O servo precisa de alimentação 5V adequada e GND comum com a ESP32.

O broker público HiveMQ é compartilhado e não oferece isolamento privado para os tópicos. Para uma demonstração escolar simples pode servir, mas não use dados privados e considere um broker com autenticação para uso permanente.

## Publicar o site

Envie `index.html`, `style.css` e `app.js` para a raiz do repositório GitHub Pages, substituindo os arquivos antigos. O arquivo `.ino` é enviado separadamente à ESP32 pela Arduino IDE; não deve ser colocado no lugar dos arquivos do site.


## Identificação acadêmica

- Instituição: Instituto Federal do Pará (IFPA), Campus Bragança.
- Curso: Informática.
- Professor: Marcus Vinícius.
- Equipe: Jalília Medeiros, Elyelda Aviz, Marya Luiza Silva, Anna Dantas e Nicole Reis.
- A logomarca horizontal do IFPA utilizada no painel é a marca institucional publicada no Wikimedia Commons: https://commons.wikimedia.org/wiki/File:Instituto_Federal_do_Par%C3%A1_-_Marca_Horizontal_2015.svg. O site carrega o SVG diretamente desse endereço.
