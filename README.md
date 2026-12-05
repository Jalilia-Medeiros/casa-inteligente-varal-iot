# Casa Inteligente — Varal IoT

Interface web acadêmica para monitoramento de sensores e controle de um varal automatizado com ESP32.

## Como executar

1. Extraia os arquivos mantendo `index.html`, `style.css` e `app.js` na mesma pasta.
2. Abra `index.html` em um navegador. Para uma apresentação local, também pode iniciar um servidor simples na pasta:
   - Python: `python -m http.server 8000`
   - Depois acesse `http://localhost:8000`
3. A interface inicia em **Modo demonstração**, com valores simulados e atualizações automáticas.

A biblioteca MQTT.js e Chart.js são carregadas por CDN; é necessária conexão com a internet para carregá-las.

## Conectar ao ESP32 via MQTT/WebSocket

Na área **Configurações → Conexão MQTT**, informe o hostname, a porta WebSocket, o protocolo (`ws` ou `wss`) e o caminho do broker. A porta TCP 1883 não é uma porta WebSocket. Em uma página HTTPS, utilize WSS.

O painel usa estes tópicos iniciais (editáveis na aba Tópicos MQTT):

| Finalidade | Tópico padrão |
|---|---|
| Telemetria JSON | `ifpa/varal/telemetria` |
| Status do dispositivo | `ifpa/varal/status` |
| Comando do varal | `ifpa/varal/comando` |
| Estado do varal | `ifpa/varal/estado` |
| Modo automático/manual | `ifpa/varal/modo` |
| Eventos | `ifpa/varal/eventos` |

### Formato de telemetria esperado

```json
{
  "temperatura": 27.4,
  "umidade": 68,
  "chuva": false,
  "varal": "estendido"
}
```

Os comandos de varal publicados são `recolhido` e `estendido`. O modo publica `automatico` ou `manual`.

**Importante:** os tópicos e o formato JSON precisam corresponder ao firmware instalado no ESP32. O código do navegador é a camada de interface; a lógica de segurança do motor, fins de curso, temporização e proteção elétrica deve ser implementada e testada no firmware/hardware. O modo demonstração não aciona equipamento físico.

## Arquivos

- `index.html`: estrutura da interface.
- `style.css`: identidade visual e responsividade.
- `app.js`: dados simulados, gráfico, eventos, controle de interface e comunicação MQTT.
