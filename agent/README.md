# Agente RMM

Agente de monitoramento para dispositivos Windows, Linux e macOS.

## Requisitos

- Node.js 18 ou superior
- Acesso à internet para conectar ao servidor RMM

## Instalação

### 1. Obtenha a chave de registro

No painel RMM:
1. Acesse **Dispositivos** → **Novo Dispositivo**
2. Preencha o nome e hostname
3. Copie a **Chave de Registro** gerada

### 2. Configure o agente

Edite o arquivo `rmm-agent.mjs` e altere:

```js
const SERVER_URL = "https://SEU-SERVIDOR.replit.app";
const REGISTRATION_KEY = "SUA-CHAVE-DE-REGISTRO";
```

Ou use variáveis de ambiente:

```bash
export RMM_SERVER="https://meu-rmm.replit.app"
export RMM_KEY="ABCD1234EFGH5678"
node rmm-agent.mjs
```

### 3. Execute o agente

```bash
node rmm-agent.mjs
```

## Instalação como serviço (Linux/systemd)

```bash
# Copiar arquivos
sudo mkdir -p /opt/rmm-agent
sudo cp rmm-agent.mjs /opt/rmm-agent/
sudo cp rmm-agent.service /etc/systemd/system/

# Editar o serviço com suas credenciais
sudo nano /etc/systemd/system/rmm-agent.service

# Ativar e iniciar
sudo systemctl daemon-reload
sudo systemctl enable rmm-agent
sudo systemctl start rmm-agent

# Ver logs
sudo journalctl -u rmm-agent -f
```

## Instalação como serviço (Windows)

Use o NSSM (https://nssm.cc):

```cmd
nssm install RMM-Agent "C:\Program Files\nodejs\node.exe" "C:\rmm-agent\rmm-agent.mjs"
nssm set RMM-Agent AppEnvironmentExtra RMM_SERVER=https://meu-rmm.replit.app
nssm set RMM-Agent AppEnvironmentExtra RMM_KEY=SUA-CHAVE
nssm start RMM-Agent
```

## O que o agente coleta

- **Heartbeat**: a cada 30 segundos — indica que o dispositivo está online
- **Métricas**: a cada 60 segundos — CPU, memória, disco, rede, uptime
- **Inventário**: enviado no registro — OS, hardware, CPU, RAM, disco

## Segurança

- Toda comunicação usa HTTPS (TLS)
- O agente se autentica com token único por dispositivo
- Comandos remotos são autorizados pelo servidor e registrados em auditoria
- O token do agente é gerado pelo servidor e armazenado localmente em `~/.rmm-agent.json`
