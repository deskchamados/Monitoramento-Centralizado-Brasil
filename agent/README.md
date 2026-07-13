# Agente RMM

Agente de monitoramento para dispositivos Windows, Linux e macOS.

## Instalação (automática — recomendada)

1. No painel RMM, acesse **Dispositivos** → **Novo Agente**, preencha o nome e o hostname e registre.
2. Abra o dispositivo criado e clique em **Baixar Instalador** → escolha **Linux (.sh)** ou **Windows (.ps1)**.
3. Copie o arquivo baixado para o dispositivo que será monitorado e execute:

   **Linux/macOS** (como root):
   ```bash
   sudo bash install-rmm-agent.sh
   ```

   **Windows** (PowerShell como Administrador):
   ```powershell
   Set-ExecutionPolicy Bypass -Scope Process -Force; .\install-rmm-agent.ps1
   ```

O instalador já vem com o endereço do servidor e a chave de registro deste dispositivo embutidos. Ele faz tudo sozinho:
- Verifica e instala o Node.js automaticamente, se necessário
- Baixa o agente
- Registra o dispositivo no servidor
- Instala e inicia o agente como serviço do sistema (systemd no Linux, Tarefa Agendada no Windows), com reinício automático em caso de queda ou reboot

Ao final, o dispositivo já aparece **Online** no painel — nenhuma edição manual de arquivos é necessária.

## Instalação manual (avançada)

Se preferir configurar manualmente, o script do agente está em `rmm-agent.mjs` e pode ser executado com variáveis de ambiente:

```bash
export RMM_SERVER="https://meu-rmm.replit.app"
export RMM_KEY="ABCD1234EFGH5678"
node rmm-agent.mjs
```

O arquivo `rmm-agent.service` é um exemplo de unit systemd, caso queira montar o serviço manualmente em vez de usar o instalador automático.

## O que o agente coleta

- **Heartbeat**: a cada 30 segundos — indica que o dispositivo está online
- **Métricas**: a cada 60 segundos — CPU, memória, disco, rede, uptime
- **Inventário**: enviado no registro — OS, hardware, CPU, RAM, disco

## Segurança

- Toda comunicação usa HTTPS (TLS)
- O agente se autentica com token único por dispositivo, obtido automaticamente no primeiro registro
- Comandos remotos são autorizados pelo servidor e registrados em auditoria
- O token do agente é armazenado localmente em `~/.rmm-agent.json` (Linux/macOS) ou na pasta do agente (Windows)
- O instalador só pode ser baixado por um usuário autenticado no painel (o link inclui a chave de registro do dispositivo)
