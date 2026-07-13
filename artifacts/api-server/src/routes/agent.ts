import { Router, type IRouter } from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { db } from "@workspace/db";
import { devicesTable } from "@workspace/db/schema";
import { eq } from "drizzle-orm";
import { requireAuth, type AuthRequest } from "../lib/auth";
import { logAudit } from "../lib/audit";

const router: IRouter = Router();

// Path to the redistributable agent script, checked into the repo at agent/rmm-agent.mjs.
// Resolved from this module's own location (stable across dev tsx and built dist),
// with a cwd-relative fallback for extra safety.
const currentDir = path.dirname(fileURLToPath(import.meta.url));
const AGENT_SCRIPT_CANDIDATES = [
  path.resolve(currentDir, "..", "..", "..", "..", "agent", "rmm-agent.mjs"), // src|dist/routes -> repo root
  path.resolve(currentDir, "..", "..", "..", "agent", "rmm-agent.mjs"),
  path.resolve(process.cwd(), "agent", "rmm-agent.mjs"),
  path.resolve(process.cwd(), "..", "..", "agent", "rmm-agent.mjs"),
];

function readAgentScript(): string {
  for (const candidate of AGENT_SCRIPT_CANDIDATES) {
    try {
      return fs.readFileSync(candidate, "utf8");
    } catch {
      // try next candidate
    }
  }
  throw new Error("Script do agente não encontrado em nenhum caminho conhecido");
}

// GET /api/agent/rmm-agent.mjs — public, no secrets embedded in this file.
// Installer scripts download it directly onto the target device.
router.get("/agent/rmm-agent.mjs", (_req, res) => {
  try {
    const content = readAgentScript();
    res.setHeader("Content-Type", "application/javascript; charset=utf-8");
    res.send(content);
  } catch {
    res.status(404).json({ error: "Script do agente não encontrado" });
  }
});

function buildServerUrl(req: AuthRequest): string {
  const forwardedProto = req.get("x-forwarded-proto");
  const protocol = forwardedProto ? forwardedProto.split(",")[0]!.trim() : req.protocol;
  return `${protocol}://${req.get("host")}`;
}

function buildLinuxInstaller(serverUrl: string, registrationKey: string, hostname: string): string {
  return `#!/usr/bin/env bash
# Instalador do Agente RMM — gerado automaticamente para "${hostname}"
# Execute como root: sudo bash install-rmm-agent.sh
set -e

SERVER_URL="${serverUrl}"
REGISTRATION_KEY="${registrationKey}"
INSTALL_DIR="/opt/rmm-agent"

if [ "$(id -u)" -ne 0 ]; then
  echo "Este instalador precisa ser executado como root (use sudo)." >&2
  exit 1
fi

echo "==> Verificando Node.js..."
if ! command -v node >/dev/null 2>&1; then
  echo "==> Node.js não encontrado. Instalando..."
  if command -v apt-get >/dev/null 2>&1; then
    curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
    apt-get install -y nodejs
  elif command -v dnf >/dev/null 2>&1; then
    curl -fsSL https://rpm.nodesource.com/setup_20.x | bash -
    dnf install -y nodejs
  elif command -v yum >/dev/null 2>&1; then
    curl -fsSL https://rpm.nodesource.com/setup_20.x | bash -
    yum install -y nodejs
  else
    echo "Não foi possível detectar um gerenciador de pacotes suportado. Instale o Node.js 18+ manualmente e execute este script novamente." >&2
    exit 1
  fi
fi

NODE_BIN="$(command -v node)"
echo "==> Node.js encontrado em $NODE_BIN"

echo "==> Baixando o agente..."
mkdir -p "$INSTALL_DIR"
curl -fsSL "$SERVER_URL/api/agent/rmm-agent.mjs" -o "$INSTALL_DIR/rmm-agent.mjs"

echo "==> Configurando serviço systemd..."
cat > /etc/systemd/system/rmm-agent.service <<EOF
[Unit]
Description=Agente RMM - Monitoramento e Gerenciamento Remoto
After=network.target
Wants=network-online.target

[Service]
Type=simple
WorkingDirectory=$INSTALL_DIR
Environment=RMM_SERVER=$SERVER_URL
Environment=RMM_KEY=$REGISTRATION_KEY
ExecStart=$NODE_BIN $INSTALL_DIR/rmm-agent.mjs
Restart=always
RestartSec=10
StandardOutput=journal
StandardError=journal
SyslogIdentifier=rmm-agent

[Install]
WantedBy=multi-user.target
EOF

echo "==> Ativando e iniciando o serviço..."
systemctl daemon-reload
systemctl enable rmm-agent
systemctl restart rmm-agent

sleep 2
if systemctl is-active --quiet rmm-agent; then
  echo ""
  echo "✅ Agente RMM instalado e em execução com sucesso!"
  echo "   Servidor: $SERVER_URL"
  echo "   Ver logs: journalctl -u rmm-agent -f"
else
  echo ""
  echo "⚠️  O serviço foi instalado mas não iniciou corretamente. Verifique com: journalctl -u rmm-agent -n 50" >&2
  exit 1
fi
`;
}

function buildWindowsInstaller(serverUrl: string, registrationKey: string, hostname: string): string {
  return `# Instalador do Agente RMM — gerado automaticamente para "${hostname}"
# Execute no PowerShell como Administrador:
#   Set-ExecutionPolicy Bypass -Scope Process -Force; .\\install-rmm-agent.ps1

$ErrorActionPreference = "Stop"

$ServerUrl = "${serverUrl}"
$RegistrationKey = "${registrationKey}"
$InstallDir = "$env:ProgramData\\RMMAgent"
$TaskName = "RMMAgent"

$currentUser = New-Object Security.Principal.WindowsPrincipal([Security.Principal.WindowsIdentity]::GetCurrent())
if (-not $currentUser.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
  Write-Error "Este instalador precisa ser executado como Administrador."
  exit 1
}

Write-Host "==> Verificando Node.js..."
$node = Get-Command node.exe -ErrorAction SilentlyContinue
if (-not $node) {
  Write-Host "==> Node.js não encontrado. Baixando e instalando..."
  $installerPath = "$env:TEMP\\node-setup.msi"
  Invoke-WebRequest -Uri "https://nodejs.org/dist/v20.18.1/node-v20.18.1-x64.msi" -OutFile $installerPath -UseBasicParsing
  Start-Process msiexec.exe -ArgumentList "/i", "\`"$installerPath\`"", "/quiet", "/norestart" -Wait
  Remove-Item $installerPath -Force -ErrorAction SilentlyContinue
  $env:Path = "$env:Path;C:\\Program Files\\nodejs\\"
  $node = Get-Command node.exe -ErrorAction SilentlyContinue
  if (-not $node) {
    Write-Error "Falha ao instalar o Node.js automaticamente. Instale o Node.js 18+ manualmente e execute este script novamente."
    exit 1
  }
}
$NodePath = $node.Source
Write-Host "==> Node.js encontrado em $NodePath"

Write-Host "==> Baixando o agente..."
New-Item -ItemType Directory -Force -Path $InstallDir | Out-Null
Invoke-WebRequest -Uri "$ServerUrl/api/agent/rmm-agent.mjs" -OutFile "$InstallDir\\rmm-agent.mjs" -UseBasicParsing

[Environment]::SetEnvironmentVariable("RMM_SERVER", $ServerUrl, "Machine")
[Environment]::SetEnvironmentVariable("RMM_KEY", $RegistrationKey, "Machine")

Write-Host "==> Configurando tarefa agendada para iniciar no boot..."
Unregister-ScheduledTask -TaskName $TaskName -Confirm:\$false -ErrorAction SilentlyContinue

$action = New-ScheduledTaskAction -Execute $NodePath -Argument "\`"$InstallDir\\rmm-agent.mjs\`"" -WorkingDirectory $InstallDir
$trigger = New-ScheduledTaskTrigger -AtStartup
$settings = New-ScheduledTaskSettingsSet -RestartCount 999 -RestartInterval (New-TimeSpan -Minutes 1) -ExecutionTimeLimit ([TimeSpan]::Zero) -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries
$principal = New-ScheduledTaskPrincipal -UserId "SYSTEM" -LogonType ServiceAccount -RunLevel Highest

Register-ScheduledTask -TaskName $TaskName -Action $action -Trigger $trigger -Settings $settings -Principal $principal -Force | Out-Null

Write-Host "==> Iniciando o agente..."
Start-ScheduledTask -TaskName $TaskName

Start-Sleep -Seconds 2
$task = Get-ScheduledTask -TaskName $TaskName -ErrorAction SilentlyContinue
if ($task -and $task.State -ne "Disabled") {
  Write-Host ""
  Write-Host "✅ Agente RMM instalado e em execução com sucesso!"
  Write-Host "   Servidor: $ServerUrl"
} else {
  Write-Warning "A tarefa foi criada, mas pode não estar em execução. Verifique com: Get-ScheduledTask -TaskName $TaskName"
}
`;
}

// GET /api/devices/:id/installer?platform=linux|windows
router.get("/devices/:id/installer", requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = parseInt(req.params["id"] as string);
    if (isNaN(id)) { res.status(400).json({ error: "ID inválido" }); return; }

    const platform = String(req.query["platform"] ?? "linux");
    if (platform !== "linux" && platform !== "windows") {
      res.status(400).json({ error: "Plataforma inválida. Use 'linux' ou 'windows'." });
      return;
    }

    const [device] = await db.select().from(devicesTable).where(eq(devicesTable.id, id));
    if (!device) { res.status(404).json({ error: "Dispositivo não encontrado" }); return; }
    if (!device.registrationKey) {
      res.status(409).json({ error: "Dispositivo não possui chave de registro" });
      return;
    }

    const serverUrl = buildServerUrl(req);
    const script = platform === "linux"
      ? buildLinuxInstaller(serverUrl, device.registrationKey, device.hostname)
      : buildWindowsInstaller(serverUrl, device.registrationKey, device.hostname);

    const filename = platform === "linux" ? "install-rmm-agent.sh" : "install-rmm-agent.ps1";

    await logAudit(req, "device.installer_download", "device", id, `Instalador (${platform}) gerado para ${device.hostname}`);

    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    res.send(script);
  } catch (err) {
    req.log.error({ err }, "Erro ao gerar instalador");
    res.status(500).json({ error: "Erro interno do servidor" });
  }
});

export default router;
