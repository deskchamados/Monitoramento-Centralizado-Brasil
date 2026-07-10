import { Router } from "express";
import { db } from "@workspace/db";
import { alertsTable, alertEventsTable, devicesTable } from "@workspace/db/schema";
import { eq, isNull, desc, sql } from "drizzle-orm";
import { requireAuth, type AuthRequest } from "../lib/auth";
import { logAudit } from "../lib/audit";

const router = Router();

// GET /api/alerts
router.get("/alerts", requireAuth, async (req: AuthRequest, res) => {
  try {
    const alerts = await db.select().from(alertsTable)
      .orderBy(desc(alertsTable.createdAt));
    res.json(alerts);
  } catch (err) {
    req.log.error({ err }, "Erro ao listar alertas");
    res.status(500).json({ error: "Erro interno do servidor" });
  }
});

// POST /api/alerts
router.post("/alerts", requireAuth, async (req: AuthRequest, res) => {
  try {
    const { name, type, threshold, enabled = true, deviceId } = req.body as {
      name?: string;
      type?: string;
      threshold?: number;
      enabled?: boolean;
      deviceId?: number;
    };

    const validTypes = ["cpu_high", "memory_high", "disk_full", "device_offline", "agent_failure"];
    if (!name || !type || threshold === undefined || !validTypes.includes(type)) {
      res.status(400).json({ error: "Dados de alerta inválidos" });
      return;
    }

    const [alert] = await db.insert(alertsTable).values({
      name: name.trim(),
      type: type as "cpu_high" | "memory_high" | "disk_full" | "device_offline" | "agent_failure",
      threshold: Number(threshold),
      enabled: Boolean(enabled),
      deviceId: deviceId ?? null,
      createdBy: req.user!.userId,
    }).returning();

    await logAudit(req, "alert.create", "alert", alert.id, `Alerta "${name}" criado`);
    res.status(201).json(alert);
  } catch (err) {
    req.log.error({ err }, "Erro ao criar alerta");
    res.status(500).json({ error: "Erro interno do servidor" });
  }
});

// PUT /api/alerts/:id
router.put("/alerts/:id", requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = parseInt(req.params["id"] as string);
    if (isNaN(id)) {
      res.status(400).json({ error: "ID inválido" });
      return;
    }

    const { name, threshold, enabled } = req.body as { name?: string; threshold?: number; enabled?: boolean };

    const [alert] = await db.update(alertsTable)
      .set({
        name: name?.trim() ?? undefined,
        threshold: threshold !== undefined ? Number(threshold) : undefined,
        enabled: enabled !== undefined ? Boolean(enabled) : undefined,
        updatedAt: new Date(),
      })
      .where(eq(alertsTable.id, id))
      .returning();

    if (!alert) {
      res.status(404).json({ error: "Alerta não encontrado" });
      return;
    }

    await logAudit(req, "alert.update", "alert", id, `Alerta "${alert.name}" atualizado`);
    res.json(alert);
  } catch (err) {
    req.log.error({ err }, "Erro ao atualizar alerta");
    res.status(500).json({ error: "Erro interno do servidor" });
  }
});

// DELETE /api/alerts/:id
router.delete("/alerts/:id", requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = parseInt(req.params["id"] as string);
    if (isNaN(id)) {
      res.status(400).json({ error: "ID inválido" });
      return;
    }

    const [alert] = await db.delete(alertsTable).where(eq(alertsTable.id, id)).returning();
    if (!alert) {
      res.status(404).json({ error: "Alerta não encontrado" });
      return;
    }

    await logAudit(req, "alert.delete", "alert", id, `Alerta "${alert.name}" removido`);
    res.status(204).send();
  } catch (err) {
    req.log.error({ err }, "Erro ao remover alerta");
    res.status(500).json({ error: "Erro interno do servidor" });
  }
});

// GET /api/alert-events
router.get("/alert-events", requireAuth, async (req: AuthRequest, res) => {
  try {
    const { resolved, limit } = req.query as { resolved?: string; limit?: string };
    const lim = Math.min(parseInt(limit ?? "50") || 50, 500);

    let query = db.select({
      id: alertEventsTable.id,
      alertId: alertEventsTable.alertId,
      deviceId: alertEventsTable.deviceId,
      deviceName: devicesTable.name,
      alertName: alertsTable.name,
      message: alertEventsTable.message,
      severity: alertEventsTable.severity,
      resolvedAt: alertEventsTable.resolvedAt,
      createdAt: alertEventsTable.createdAt,
    })
      .from(alertEventsTable)
      .leftJoin(devicesTable, eq(alertEventsTable.deviceId, devicesTable.id))
      .leftJoin(alertsTable, eq(alertEventsTable.alertId, alertsTable.id))
      .orderBy(desc(alertEventsTable.createdAt))
      .limit(lim);

    if (resolved === "false") {
      query = query.where(isNull(alertEventsTable.resolvedAt)) as typeof query;
    } else if (resolved === "true") {
      query = query.where(sql`${alertEventsTable.resolvedAt} is not null`) as typeof query;
    }

    const events = await query;
    res.json(events);
  } catch (err) {
    req.log.error({ err }, "Erro ao listar eventos de alerta");
    res.status(500).json({ error: "Erro interno do servidor" });
  }
});

// POST /api/alert-events/:id/resolve
router.post("/alert-events/:id/resolve", requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = parseInt(req.params["id"] as string);
    if (isNaN(id)) {
      res.status(400).json({ error: "ID inválido" });
      return;
    }

    const [event] = await db.update(alertEventsTable)
      .set({ resolvedAt: new Date() })
      .where(eq(alertEventsTable.id, id))
      .returning();

    if (!event) {
      res.status(404).json({ error: "Evento não encontrado" });
      return;
    }

    await logAudit(req, "alert.resolve", "alert_event", id, `Evento de alerta #${id} resolvido`);
    res.json(event);
  } catch (err) {
    req.log.error({ err }, "Erro ao resolver evento de alerta");
    res.status(500).json({ error: "Erro interno do servidor" });
  }
});

export default router;
