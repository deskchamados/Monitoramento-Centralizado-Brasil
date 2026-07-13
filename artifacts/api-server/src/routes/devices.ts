import { Router } from "express";
import { db } from "@workspace/db";
import { devicesTable, metricsTable, eventsTable, commandsTable } from "@workspace/db/schema";
import { eq, desc, ilike, or, and, lt, sql } from "drizzle-orm";
import { requireAuth, type AuthRequest } from "../lib/auth";
import { broadcast } from "../lib/websocket";
import { logAudit } from "../lib/audit";
import crypto from "crypto";

const router = Router();

function generateAgentToken(): string {
  return crypto.randomBytes(32).toString("hex");
}

function generateRegistrationKey(): string {
  return crypto.randomBytes(16).toString("hex").toUpperCase();
}

// GET /api/devices
router.get("/devices", requireAuth, async (req: AuthRequest, res) => {
  try {
    const { status, search } = req.query as { status?: string; search?: string };

    const conditions = [];
    if (status && status !== "all") {
      conditions.push(eq(devicesTable.status, status as "online" | "offline" | "unknown"));
    }
    if (search) {
      conditions.push(
        or(
          ilike(devicesTable.name, `%${search}%`),
          ilike(devicesTable.hostname, `%${search}%`),
          ilike(devicesTable.ipAddress, `%${search}%`),
        )
      );
    }

    const devices = await db.select().from(devicesTable)
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(desc(devicesTable.lastSeen), desc(devicesTable.createdAt));

    res.json(devices.map(d => ({
      id: d.id,
      name: d.name,
      hostname: d.hostname,
      os: d.os,
      osVersion: d.osVersion,
      arch: d.arch,
      manufacturer: d.manufacturer,
      model: d.model,
      cpuModel: d.cpuModel,
      ramTotal: d.ramTotal,
      status: d.status,
      lastSeen: d.lastSeen,
      agentVersion: d.agentVersion,
      ipAddress: d.ipAddress,
      createdAt: d.createdAt,
    })));
  } catch (err) {
    req.log.error({ err }, "Erro ao listar dispositivos");
    res.status(500).json({ error: "Erro interno do servidor" });
  }
});

// POST /api/devices
router.post("/devices", requireAuth, async (req: AuthRequest, res) => {
  try {
    const { name, hostname, description } = req.body as { name?: string; hostname?: string; description?: string };

    if (!name || !hostname) {
      res.status(400).json({ error: "Nome e hostname são obrigatórios" });
      return;
    }

    const registrationKey = generateRegistrationKey();

    const [device] = await db.insert(devicesTable).values({
      name: name.trim(),
      hostname: hostname.trim(),
      description: description?.trim() ?? null,
      registrationKey,
      status: "unknown",
    }).returning();

    await logAudit(req, "device.create", "device", device.id, `Dispositivo "${name}" cadastrado`);

    res.status(201).json({
      ...device,
    });
  } catch (err) {
    req.log.error({ err }, "Erro ao criar dispositivo");
    res.status(500).json({ error: "Erro interno do servidor" });
  }
});

// POST /api/devices/register (agent registration) - must be before /:id routes
router.post("/devices/register", async (req, res) => {
  try {
    const {
      hostname, registrationKey, os, osVersion, arch, manufacturer, model,
      cpuModel, cpuCores, ramTotal, diskTotal, serialNumber, ipAddress, agentVersion,
    } = req.body as Record<string, string | number | undefined>;

    if (!hostname || !registrationKey) {
      res.status(400).json({ error: "Hostname e chave de registro são obrigatórios" });
      return;
    }

    const [device] = await db.select().from(devicesTable)
      .where(eq(devicesTable.registrationKey, String(registrationKey)));

    if (!device) {
      res.status(401).json({ error: "Chave de registro inválida" });
      return;
    }

    const agentToken = device.agentToken ?? generateAgentToken();

    const [updated] = await db.update(devicesTable)
      .set({
        hostname: String(hostname),
        os: os ? String(os) : null,
        osVersion: osVersion ? String(osVersion) : null,
        arch: arch ? String(arch) : null,
        manufacturer: manufacturer ? String(manufacturer) : null,
        model: model ? String(model) : null,
        cpuModel: cpuModel ? String(cpuModel) : null,
        cpuCores: cpuCores ? Number(cpuCores) : null,
        ramTotal: ramTotal ? Number(ramTotal) : null,
        diskTotal: diskTotal ? Number(diskTotal) : null,
        serialNumber: serialNumber ? String(serialNumber) : null,
        ipAddress: ipAddress ? String(ipAddress) : null,
        agentVersion: agentVersion ? String(agentVersion) : null,
        agentToken,
        status: "online",
        lastSeen: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(devicesTable.id, device.id))
      .returning();

    await db.insert(eventsTable).values({
      deviceId: updated.id,
      type: "agent.registered",
      message: `Agente registrado no dispositivo ${updated.hostname}`,
    });

    broadcast("device:status", { deviceId: updated.id, status: "online" });

    res.json({ deviceId: updated.id, agentToken });
  } catch (err) {
    req.log.error({ err }, "Erro ao registrar agente");
    res.status(500).json({ error: "Erro interno do servidor" });
  }
});

// GET /api/devices/:id
router.get("/devices/:id", requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = parseInt(req.params["id"] as string);
    if (isNaN(id)) { res.status(400).json({ error: "ID inválido" }); return; }

    const [device] = await db.select().from(devicesTable).where(eq(devicesTable.id, id));
    if (!device) { res.status(404).json({ error: "Dispositivo não encontrado" }); return; }

    const [latestMetrics] = await db.select().from(metricsTable)
      .where(eq(metricsTable.deviceId, id))
      .orderBy(desc(metricsTable.timestamp))
      .limit(1);

    res.json({
      id: device.id,
      name: device.name,
      hostname: device.hostname,
      os: device.os,
      osVersion: device.osVersion,
      arch: device.arch,
      manufacturer: device.manufacturer,
      model: device.model,
      cpuModel: device.cpuModel,
      cpuCores: device.cpuCores,
      ramTotal: device.ramTotal,
      diskTotal: device.diskTotal,
      serialNumber: device.serialNumber,
      status: device.status,
      lastSeen: device.lastSeen,
      agentVersion: device.agentVersion,
      ipAddress: device.ipAddress,
      // agentToken intentionally omitted — secret material for agent use only
      uptime: device.uptime,
      createdAt: device.createdAt,
      latestMetrics: latestMetrics ?? null,
    });
  } catch (err) {
    req.log.error({ err }, "Erro ao buscar dispositivo");
    res.status(500).json({ error: "Erro interno do servidor" });
  }
});

// PUT /api/devices/:id
router.put("/devices/:id", requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = parseInt(req.params["id"] as string);
    if (isNaN(id)) { res.status(400).json({ error: "ID inválido" }); return; }

    const { name, description } = req.body as { name?: string; description?: string };

    const [device] = await db.update(devicesTable)
      .set({ name: name?.trim(), description: description?.trim() ?? null, updatedAt: new Date() })
      .where(eq(devicesTable.id, id))
      .returning();

    if (!device) { res.status(404).json({ error: "Dispositivo não encontrado" }); return; }

    await logAudit(req, "device.update", "device", id, `Dispositivo "${device.name}" atualizado`);
    res.json(device);
  } catch (err) {
    req.log.error({ err }, "Erro ao atualizar dispositivo");
    res.status(500).json({ error: "Erro interno do servidor" });
  }
});

// DELETE /api/devices/:id
router.delete("/devices/:id", requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = parseInt(req.params["id"] as string);
    if (isNaN(id)) { res.status(400).json({ error: "ID inválido" }); return; }

    const [device] = await db.delete(devicesTable).where(eq(devicesTable.id, id)).returning();
    if (!device) { res.status(404).json({ error: "Dispositivo não encontrado" }); return; }

    await logAudit(req, "device.delete", "device", id, `Dispositivo "${device.name}" removido`);
    res.status(204).send();
  } catch (err) {
    req.log.error({ err }, "Erro ao remover dispositivo");
    res.status(500).json({ error: "Erro interno do servidor" });
  }
});

// POST /api/devices/:id/heartbeat
router.post("/devices/:id/heartbeat", async (req, res) => {
  try {
    const id = parseInt(req.params["id"] as string);
    if (isNaN(id)) { res.status(400).json({ error: "ID inválido" }); return; }

    const { agentToken, uptime, ipAddress } = req.body as { agentToken?: string; uptime?: number; ipAddress?: string };

    if (!agentToken) { res.status(401).json({ error: "Token do agente não fornecido" }); return; }

    const [device] = await db.select().from(devicesTable).where(eq(devicesTable.id, id));
    if (!device || device.agentToken !== agentToken) {
      res.status(401).json({ error: "Token do agente inválido" });
      return;
    }

    const wasOffline = device.status === "offline";

    await db.update(devicesTable).set({
      status: "online",
      lastSeen: new Date(),
      uptime: uptime ?? device.uptime,
      ipAddress: ipAddress ?? device.ipAddress,
      updatedAt: new Date(),
    }).where(eq(devicesTable.id, id));

    if (wasOffline) {
      broadcast("device:status", { deviceId: id, status: "online" });
      await db.insert(eventsTable).values({
        deviceId: id,
        type: "device.online",
        message: `Dispositivo ${device.hostname} voltou a ficar online`,
      });
    }

    const pendingCommands = await db.select().from(commandsTable)
      .where(and(eq(commandsTable.deviceId, id), eq(commandsTable.status, "pending")))
      .orderBy(commandsTable.createdAt);

    if (pendingCommands.length > 0) {
      await db.update(commandsTable)
        .set({ status: "sent" })
        .where(and(eq(commandsTable.deviceId, id), eq(commandsTable.status, "pending")));
    }

    res.json({
      ok: true,
      commands: pendingCommands.map(c => ({ id: c.id, type: c.type, payload: c.payload })),
    });
  } catch (err) {
    req.log.error({ err }, "Erro no heartbeat");
    res.status(500).json({ error: "Erro interno do servidor" });
  }
});

// GET /api/devices/:id/metrics
router.get("/devices/:id/metrics", requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = parseInt(req.params["id"] as string);
    if (isNaN(id)) { res.status(400).json({ error: "ID inválido" }); return; }

    const metrics = await db.select().from(metricsTable)
      .where(eq(metricsTable.deviceId, id))
      .orderBy(desc(metricsTable.timestamp))
      .limit(60);

    res.json(metrics.reverse());
  } catch (err) {
    req.log.error({ err }, "Erro ao buscar métricas");
    res.status(500).json({ error: "Erro interno do servidor" });
  }
});

// POST /api/devices/:id/metrics (agent)
router.post("/devices/:id/metrics", async (req, res) => {
  try {
    const id = parseInt(req.params["id"] as string);
    if (isNaN(id)) { res.status(400).json({ error: "ID inválido" }); return; }

    const {
      agentToken, cpuUsage, memoryUsage, memoryUsed,
      diskUsage, diskUsed, networkRx, networkTx, uptime,
    } = req.body as Record<string, string | number | undefined>;

    if (!agentToken) { res.status(401).json({ error: "Token do agente não fornecido" }); return; }

    const [device] = await db.select().from(devicesTable).where(eq(devicesTable.id, id));
    if (!device || device.agentToken !== String(agentToken)) {
      res.status(401).json({ error: "Token do agente inválido" });
      return;
    }

    const [metric] = await db.insert(metricsTable).values({
      deviceId: id,
      cpuUsage: cpuUsage !== undefined ? Number(cpuUsage) : null,
      memoryUsage: memoryUsage !== undefined ? Number(memoryUsage) : null,
      memoryUsed: memoryUsed !== undefined ? Number(memoryUsed) : null,
      diskUsage: diskUsage !== undefined ? Number(diskUsage) : null,
      diskUsed: diskUsed !== undefined ? Number(diskUsed) : null,
      networkRx: networkRx !== undefined ? Number(networkRx) : null,
      networkTx: networkTx !== undefined ? Number(networkTx) : null,
      uptime: uptime !== undefined ? Number(uptime) : null,
    }).returning();

    broadcast("metrics:update", { deviceId: id, metrics: metric });

    await db.update(devicesTable).set({
      lastSeen: new Date(),
      uptime: uptime !== undefined ? Number(uptime) : device.uptime,
      status: "online",
      updatedAt: new Date(),
    }).where(eq(devicesTable.id, id));

    // Cleanup: keep only latest 1000 metrics per device (timestamp-based, safe under concurrency)
    await db.execute(
      sql`DELETE FROM ${metricsTable}
          WHERE device_id = ${id}
          AND timestamp < (
            SELECT timestamp FROM ${metricsTable}
            WHERE device_id = ${id}
            ORDER BY timestamp DESC
            OFFSET 999 LIMIT 1
          )`
    );

    res.status(201).json({ ok: true });
  } catch (err) {
    req.log.error({ err }, "Erro ao registrar métricas");
    res.status(500).json({ error: "Erro interno do servidor" });
  }
});

// GET /api/devices/:id/latest-metrics
router.get("/devices/:id/latest-metrics", requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = parseInt(req.params["id"] as string);
    if (isNaN(id)) { res.status(400).json({ error: "ID inválido" }); return; }

    const [metric] = await db.select().from(metricsTable)
      .where(eq(metricsTable.deviceId, id))
      .orderBy(desc(metricsTable.timestamp))
      .limit(1);

    if (!metric) { res.status(404).json({ error: "Métricas não encontradas" }); return; }
    res.json(metric);
  } catch (err) {
    req.log.error({ err }, "Erro ao buscar métricas recentes");
    res.status(500).json({ error: "Erro interno do servidor" });
  }
});

// GET /api/devices/:id/events
router.get("/devices/:id/events", requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = parseInt(req.params["id"] as string);
    if (isNaN(id)) { res.status(400).json({ error: "ID inválido" }); return; }

    const events = await db.select().from(eventsTable)
      .where(eq(eventsTable.deviceId, id))
      .orderBy(desc(eventsTable.createdAt))
      .limit(50);

    res.json(events.map(e => ({
      id: e.id,
      deviceId: e.deviceId,
      deviceName: null,
      type: e.type,
      message: e.message,
      createdAt: e.createdAt,
    })));
  } catch (err) {
    req.log.error({ err }, "Erro ao buscar eventos do dispositivo");
    res.status(500).json({ error: "Erro interno do servidor" });
  }
});

// POST /api/devices/:id/command
router.post("/devices/:id/command", requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = parseInt(req.params["id"] as string);
    if (isNaN(id)) { res.status(400).json({ error: "ID inválido" }); return; }

    const { type, payload } = req.body as { type?: string; payload?: string };

    const validTypes = ["restart", "shutdown", "logoff", "update_agent", "collect_logs"];
    if (!type || !validTypes.includes(type)) {
      res.status(400).json({ error: "Tipo de comando inválido" });
      return;
    }

    const [device] = await db.select().from(devicesTable).where(eq(devicesTable.id, id));
    if (!device) { res.status(404).json({ error: "Dispositivo não encontrado" }); return; }

    const [command] = await db.insert(commandsTable).values({
      deviceId: id,
      issuedBy: req.user!.userId,
      type: type as "restart" | "shutdown" | "logoff" | "update_agent" | "collect_logs",
      payload: payload ?? null,
      status: "pending",
    }).returning();

    await logAudit(req, `command.${type}`, "device", id, `Comando "${type}" enviado para ${device.hostname}`);

    await db.insert(eventsTable).values({
      deviceId: id,
      type: `command.${type}`,
      message: `Comando "${type}" enviado por ${req.user!.username}`,
    });

    res.json({ commandId: command.id, status: "pending" });
  } catch (err) {
    req.log.error({ err }, "Erro ao enviar comando");
    res.status(500).json({ error: "Erro interno do servidor" });
  }
});

export default router;
