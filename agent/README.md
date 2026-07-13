# Agente RMM

Agente de monitoramento para dispositivos Windows, Linux e macOS.

## Instalação (automática — recomendada)

1. No painel RMM, acesse **Dispositivos** → **Novo Agente**, preencha o nome e o hostname e registre.
2. No passo seguinte (ou depois, no dispositivo → **Instalar Agente**), copie o comando de uma linha para a plataforma desejada.
3. Cole e execute no dispositivo alvo — **não precisa baixar arquivo nenhum**:

   **Windows** — abra o PowerShell (não precisa ser como Administrador; o próprio comando se eleva) e cole:
   ```powershell
   irm "https://SEU-SERVIDOR/api/devices/ID/installer.ps1?key=CHAVE" | iex
   ```

   **Linux/macOS** — abra um terminal e cole:
   ```bash
   curl -fsSL "https://SEU-SERVIDOR/api/devices/ID/installer.sh?key=CHAVE" | sudo bash
   ```

Prefere um arquivo em vez de colar o comando? O painel também oferece o download do `.sh`/`.ps1` equivalente, com o mesmo conteúdo (o comando de uma linha é só um jeito mais rápido de rodar o mesmo instalador direto do servidor, sem passar por um arquivo local).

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
- O link/comando de instalação só é gerado para um usuário autenticado no painel; ele embute a chave de registro única daquele dispositivo, que autoriza a instalação sem exigir login no dispositivo alvo — trate esse link como uma credencial e não o compartilhe publicamente
