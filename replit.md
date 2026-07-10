# Plataforma RMM

Plataforma de **Monitoramento e Gerenciamento Remoto** (RMM) completa, desenvolvida em Português Brasil.

## O que é

Sistema tipo ConnectWise / NinjaRMM com:
- **Monitoramento em tempo real** — CPU, memória, disco, rede, uptime
- **Agente instalável** — script Node.js para Windows, Linux e macOS
- **Dashboard ao vivo** — WebSocket para atualizações sem refresh
- **Alertas configuráveis** — CPU, memória, disco, dispositivo offline
- **Controle remoto** — reiniciar, desligar, logoff via painel
- **Auditoria completa** — registro de todas as ações dos operadores

## Credenciais de demonstração

```
Email: admin@rmm.local
Senha: admin123
```

## Estrutura do projeto

```
artifacts/
  api-server/      — Backend Express + Drizzle ORM + WebSocket
  rmm-dashboard/   — Frontend React + Vite (tema escuro NOC)
agent/
  rmm-agent.mjs    — Agente instalável nos dispositivos
  README.md        — Instruções de instalação do agente
lib/
  db/              — Schema Drizzle (PostgreSQL)
  api-client-react/ — Hooks React gerados via OpenAPI
  api-spec/        — Especificação OpenAPI
  api-zod/         — Schemas Zod gerados
```

## Rotas do painel

| Rota | Descrição |
|------|-----------|
| `/login` | Autenticação |
| `/` | Dashboard — visão geral |
| `/dispositivos` | Inventário de dispositivos |
| `/dispositivos/:id` | Telemetria detalhada + comandos remotos |
| `/alertas` | Alertas ativos + regras |
| `/eventos` | Log global de eventos |
| `/auditoria` | Log de auditoria |
| `/configuracoes` | Perfil + chave de registro do agente |

## API

Base URL: `/api`

| Endpoint | Método | Descrição |
|----------|--------|-----------|
| `/api/auth/login` | POST | Login com email/senha |
| `/api/auth/register` | POST | Registrar usuário (primeiro = admin) |
| `/api/devices` | GET/POST | Listar / criar dispositivos |
| `/api/devices/register` | POST | Registro do agente |
| `/api/devices/:id/heartbeat` | POST | Heartbeat do agente (30s) |
| `/api/devices/:id/metrics` | POST | Envio de métricas |
| `/api/ws` | WS | WebSocket em tempo real |

## Agente RMM

Para monitorar um dispositivo:

1. Acesse **Configurações** no painel → copie a **Chave de Registro**
2. Copie o arquivo `agent/rmm-agent.mjs` para o dispositivo
3. Configure `SERVER_URL` e `REGISTRATION_KEY` no arquivo
4. Execute: `node rmm-agent.mjs`

Ver `agent/README.md` para instalação como serviço systemd/Windows.

## Stack técnica

- **Backend**: Node.js + Express 5 + Drizzle ORM + PostgreSQL + WebSocket (ws)
- **Frontend**: React 19 + Vite + TanStack Query + Recharts + shadcn/ui
- **Auth**: JWT (SESSION_SECRET) + bcrypt para senhas
- **Monorepo**: pnpm workspaces

## User preferences

- Idioma: Português Brasil (PT-BR) em toda a interface
- Tema: Escuro (NOC / sala de operações)
- Tipografia de métricas: monoespaçada
