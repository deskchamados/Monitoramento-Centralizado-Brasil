#!/usr/bin/env node
/**
 * Agente RMM - Plataforma de Monitoramento e Gerenciamento Remoto
 * 
 * Requisitos: Node.js 18+
 * 
 * Instalação:
 *   1. Copie este arquivo para o dispositivo a ser monitorado
 *   2. Configure as variáveis abaixo (SERVER_URL e REGISTRATION_KEY)
 *   3. Execute: node rmm-agent.mjs
 *   4. Para rodar como serviço no Linux:
 *      sudo cp rmm-agent.service /etc/systemd/system/
 *      sudo systemctl enable rmm-agent
 *      sudo systemctl start rmm-agent
 * 
 * Para rodar no Windows como serviço:
 *   Instale o NSSM (Non-Sucking Service Manager) e configure:
 *   nssm install RMM-Agent node "C:\caminho\rmm-agent.mjs"
 */

import os from "os";
import fs from "fs";
import path from "path";
import { execSync } from "child_process";

// ============================================================
// CONFIGURAÇÃO - Edite estas variáveis antes de instalar
// ============================================================
const SERVER_URL = process.env.RMM_SERVER || "https://SEU-SERVIDOR.replit.app";
const REGISTRATION_KEY = process.env.RMM_KEY || "SUA-CHAVE-DE-REGISTRO";
const AGENT_VERSION = "1.0.0";
const HEARTBEAT_INTERVAL = 30 * 1000;  // 30 segundos
const METRICS_INTERVAL = 60 * 1000;    // 60 segundos
// ============================================================

const CONFIG_FILE = path.join(os.homedir(), ".rmm-agent.json");

function loadConfig() {
  try {
    if (fs.existsSync(CONFIG_FILE)) {
      return JSON.parse(fs.readFileSync(CONFIG_FILE, "utf8"));
    }
  } catch {}
  return {};
}

function saveConfig(config) {
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2), "utf8");
}

function log(level, message, data) {
  const ts = new Date().toISOString();
  const entry = data ? `${message} ${JSON.stringify(data)}` : message;
  console.log(`[${ts}] [${level.toUpperCase()}] ${entry}`);
}

function getOsInfo() {
  const platform = os.platform();
  const release = os.release();
  let osName = "Desconhecido";

  if (platform === "linux") {
    try {
      const etc = fs.readFileSync("/etc/os-release", "utf8");
      const match = etc.match(/PRETTY_NAME="(.+?)"/);
      osName = match ? match[1] : `Linux ${release}`;
    } catch {
      osName = `Linux ${release}`;
    }
  } else if (platform === "win32") {
    try {
      const ver = execSync("ver", { encoding: "utf8" }).trim();
      osName = ver || `Windows ${release}`;
    } catch {
      osName = `Windows ${release}`;
    }
  } else if (platform === "darwin") {
    try {
      const ver = execSync("sw_vers -productVersion", { encoding: "utf8" }).trim();
      osName = `macOS ${ver}`;
    } catch {
      osName = `macOS ${release}`;
    }
  }

  return {
    os: platform === "linux" ? "Linux" : platform === "win32" ? "Windows" : platform === "darwin" ? "macOS" : platform,
    osVersion: osName,
    arch: os.arch(),
    hostname: os.hostname(),
  };
}

function getHardwareInfo() {
  const cpus = os.cpus();
  const totalMem = os.totalmem();

  let manufacturer = "Desconhecido";
  let model = "Desconhecido";
  let serialNumber = null;
  let diskTotal = null;

  // Try to get disk info
  try {
    if (os.platform() === "linux") {
      const df = execSync("df -B1 / --output=size 2>/dev/null | tail -1", { encoding: "utf8" });
      diskTotal = parseInt(df.trim());
    } else if (os.platform() === "darwin") {
      const df = execSync("df -k / | tail -1 | awk '{print $2}'", { encoding: "utf8" });
      diskTotal = parseInt(df.trim()) * 1024;
    }
  } catch {}

  // Try to get manufacturer/model info
  try {
    if (os.platform() === "linux") {
      try { manufacturer = fs.readFileSync("/sys/class/dmi/id/sys_vendor", "utf8").trim(); } catch {}
      try { model = fs.readFileSync("/sys/class/dmi/id/product_name", "utf8").trim(); } catch {}
      try { serialNumber = fs.readFileSync("/sys/class/dmi/id/product_serial", "utf8").trim(); } catch {}
    }
  } catch {}

  return {
    manufacturer,
    model,
    cpuModel: cpus[0]?.model ?? "Desconhecido",
    cpuCores: cpus.length,
    ramTotal: Math.round(totalMem / 1024 / 1024),  // MB
    diskTotal: diskTotal ? Math.round(diskTotal / 1024 / 1024) : null,  // MB
    serialNumber,
  };
}

function getNetworkInfo() {
  const interfaces = os.networkInterfaces();
  for (const [name, addrs] of Object.entries(interfaces)) {
    if (!addrs) continue;
    for (const addr of addrs) {
      if (addr.family === "IPv4" && !addr.internal) {
        return addr.address;
      }
    }
  }
  return null;
}

async function getCpuUsage() {
  return new Promise((resolve) => {
    const cpus1 = os.cpus();
    setTimeout(() => {
      const cpus2 = os.cpus();
      let totalIdle = 0;
      let totalTick = 0;

      cpus2.forEach((cpu, i) => {
        const idle2 = cpu.times.idle;
        const idle1 = cpus1[i].times.idle;
        const times2 = Object.values(cpu.times).reduce((a, b) => a + b, 0);
        const times1 = Object.values(cpus1[i].times).reduce((a, b) => a + b, 0);
        totalIdle += idle2 - idle1;
        totalTick += times2 - times1;
      });

      const usage = 100 - (100 * totalIdle) / totalTick;
      resolve(Math.round(usage * 10) / 10);
    }, 1000);
  });
}

function getMemoryMetrics() {
  const total = os.totalmem();
  const free = os.freemem();
  const used = total - free;
  const usagePct = (used / total) * 100;

  return {
    memoryUsage: Math.round(usagePct * 10) / 10,
    memoryUsed: Math.round(used / 1024 / 1024),  // MB
  };
}

function getDiskMetrics() {
  try {
    let diskUsage = null;
    let diskUsed = null;

    if (os.platform() === "linux") {
      const df = execSync("df / --output=pcent,used 2>/dev/null | tail -1", { encoding: "utf8" });
      const parts = df.trim().split(/\s+/);
      diskUsage = parseFloat(parts[0].replace("%", ""));
      diskUsed = Math.round(parseInt(parts[1]) / 1024);  // MB
    } else if (os.platform() === "darwin") {
      const df = execSync("df -k / | tail -1", { encoding: "utf8" }).trim().split(/\s+/);
      const used = parseInt(df[2]);
      const total = parseInt(df[1]);
      diskUsage = Math.round((used / total) * 100 * 10) / 10;
      diskUsed = Math.round(used / 1024);  // MB
    }

    return { diskUsage, diskUsed };
  } catch {
    return { diskUsage: null, diskUsed: null };
  }
}

function getNetworkStats() {
  // Basic network stats (cross-platform approximation)
  try {
    if (os.platform() === "linux") {
      const stats = fs.readFileSync("/proc/net/dev", "utf8");
      const lines = stats.split("\n").slice(2);
      let totalRx = 0;
      let totalTx = 0;
      for (const line of lines) {
        const parts = line.trim().split(/\s+/);
        if (parts.length >= 10 && !parts[0].startsWith("lo:")) {
          totalRx += parseInt(parts[1]) || 0;
          totalTx += parseInt(parts[9]) || 0;
        }
      }
      return { networkRx: totalRx, networkTx: totalTx };
    }
  } catch {}
  return { networkRx: null, networkTx: null };
}

async function apiRequest(path, method = "GET", body = null, token = null) {
  const url = `${SERVER_URL}/api${path}`;
  const headers = { "Content-Type": "application/json" };
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const options = {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  };

  const response = await fetch(url, options);
  const data = await response.json();
  return { ok: response.ok, status: response.status, data };
}

async function registerDevice(config) {
  log("info", "Registrando dispositivo no servidor...");

  const osInfo = getOsInfo();
  const hwInfo = getHardwareInfo();
  const ipAddress = getNetworkInfo();

  const { ok, data } = await apiRequest("/devices/register", "POST", {
    hostname: osInfo.hostname,
    registrationKey: REGISTRATION_KEY,
    os: osInfo.os,
    osVersion: osInfo.osVersion,
    arch: osInfo.arch,
    manufacturer: hwInfo.manufacturer,
    model: hwInfo.model,
    cpuModel: hwInfo.cpuModel,
    cpuCores: hwInfo.cpuCores,
    ramTotal: hwInfo.ramTotal,
    diskTotal: hwInfo.diskTotal,
    serialNumber: hwInfo.serialNumber,
    ipAddress,
    agentVersion: AGENT_VERSION,
  });

  if (!ok) {
    throw new Error(`Falha no registro: ${data.error || "Erro desconhecido"}`);
  }

  config.deviceId = data.deviceId;
  config.agentToken = data.agentToken;
  saveConfig(config);

  log("info", `Dispositivo registrado com sucesso`, { deviceId: data.deviceId });
  return config;
}

async function sendHeartbeat(config) {
  const { ok, data } = await apiRequest(
    `/devices/${config.deviceId}/heartbeat`,
    "POST",
    {
      agentToken: config.agentToken,
      uptime: Math.floor(os.uptime()),
      ipAddress: getNetworkInfo(),
    }
  );

  if (!ok) {
    log("warn", "Falha no heartbeat", { status: data.error });
    return;
  }

  // Execute pending commands
  if (data.commands && data.commands.length > 0) {
    for (const cmd of data.commands) {
      log("info", `Executando comando: ${cmd.type}`);
      await executeCommand(cmd);
    }
  }
}

async function executeCommand(cmd) {
  try {
    switch (cmd.type) {
      case "restart":
        log("warn", "Reiniciando sistema...");
        if (os.platform() === "linux") execSync("shutdown -r now", { timeout: 5000 });
        else if (os.platform() === "win32") execSync("shutdown /r /t 0");
        else if (os.platform() === "darwin") execSync("sudo shutdown -r now");
        break;

      case "shutdown":
        log("warn", "Desligando sistema...");
        if (os.platform() === "linux") execSync("shutdown -h now", { timeout: 5000 });
        else if (os.platform() === "win32") execSync("shutdown /s /t 0");
        else if (os.platform() === "darwin") execSync("sudo shutdown -h now");
        break;

      case "logoff":
        log("info", "Fazendo logoff do usuário...");
        if (os.platform() === "win32") execSync("logoff");
        else if (os.platform() === "linux") execSync("pkill -KILL -u $USER");
        break;

      case "collect_logs":
        log("info", "Coletando logs do sistema...");
        // Future implementation
        break;

      case "update_agent":
        log("info", "Atualização do agente solicitada");
        // Future implementation
        break;

      default:
        log("warn", `Comando desconhecido: ${cmd.type}`);
    }
  } catch (err) {
    log("error", `Erro ao executar comando ${cmd.type}`, { error: err.message });
  }
}

async function sendMetrics(config) {
  const cpuUsage = await getCpuUsage();
  const memMetrics = getMemoryMetrics();
  const diskMetrics = getDiskMetrics();
  const netStats = getNetworkStats();

  const { ok, data } = await apiRequest(
    `/devices/${config.deviceId}/metrics`,
    "POST",
    {
      agentToken: config.agentToken,
      cpuUsage,
      memoryUsage: memMetrics.memoryUsage,
      memoryUsed: memMetrics.memoryUsed,
      diskUsage: diskMetrics.diskUsage,
      diskUsed: diskMetrics.diskUsed,
      networkRx: netStats.networkRx,
      networkTx: netStats.networkTx,
      uptime: Math.floor(os.uptime()),
    }
  );

  if (ok) {
    log("info", "Métricas enviadas", {
      cpu: `${cpuUsage}%`,
      mem: `${memMetrics.memoryUsage}%`,
      disk: diskMetrics.diskUsage ? `${diskMetrics.diskUsage}%` : "N/A",
    });
  } else {
    log("warn", "Falha ao enviar métricas", { error: data.error });
  }
}

async function main() {
  log("info", `Agente RMM v${AGENT_VERSION} iniciando...`);
  log("info", `Servidor: ${SERVER_URL}`);
  log("info", `Hostname: ${os.hostname()}`);

  let config = loadConfig();

  // Register if not yet registered
  if (!config.deviceId || !config.agentToken) {
    let retries = 0;
    while (retries < 10) {
      try {
        config = await registerDevice(config);
        break;
      } catch (err) {
        retries++;
        log("error", `Erro ao registrar (tentativa ${retries}/10)`, { error: err.message });
        await new Promise(r => setTimeout(r, 10000 * retries));
      }
    }

    if (!config.deviceId) {
      log("error", "Não foi possível registrar o dispositivo. Encerrando.");
      process.exit(1);
    }
  } else {
    log("info", `Retomando sessão`, { deviceId: config.deviceId });
  }

  // Heartbeat loop
  async function heartbeatLoop() {
    while (true) {
      try {
        await sendHeartbeat(config);
      } catch (err) {
        log("warn", "Erro no heartbeat, tentando novamente em 30s", { error: err.message });
      }
      await new Promise(r => setTimeout(r, HEARTBEAT_INTERVAL));
    }
  }

  // Metrics loop
  async function metricsLoop() {
    // Wait a bit before first metrics send
    await new Promise(r => setTimeout(r, 5000));
    while (true) {
      try {
        await sendMetrics(config);
      } catch (err) {
        log("warn", "Erro ao enviar métricas", { error: err.message });
      }
      await new Promise(r => setTimeout(r, METRICS_INTERVAL));
    }
  }

  // Run both loops concurrently
  heartbeatLoop();
  metricsLoop();

  log("info", "Agente iniciado. Pressione Ctrl+C para parar.");
}

main().catch(err => {
  log("error", "Erro fatal", { error: err.message });
  process.exit(1);
});
