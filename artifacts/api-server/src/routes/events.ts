import { Router } from "express";
import { db } from "@workspace/db";
import { eventsTable, devicesTable, auditLogsTable, usersTable } from "@workspace/db/schema";
import { eq, desc, sql } from "drizzle-orm";
import { requireAuth, type AuthRequest } from "../lib/auth";

const router = Router();

// GET /api/events
router.get("/events", requireAuth, async (req: AuthRequest, res) => {
  try {
    const { limit, deviceId } = req.query as { limit?: string; deviceId?: string };
    const lim = Math.min(parseInt(limit ?? "100") || 100, 1000);

    let baseQuery = db.select({
      id: eventsTable.id,
      deviceId: eventsTable.deviceId,
      deviceName: devicesTable.name,
      type: eventsTable.type,
      message: eventsTable.message,
      createdAt: eventsTable.createdAt,
    })
      .from(eventsTable)
      .leftJoin(devicesTable, eq(eventsTable.deviceId, devicesTable.id))
      .orderBy(desc(eventsTable.createdAt))
      .limit(lim);

    if (deviceId) {
      const did = parseInt(deviceId);
      if (!isNaN(did)) {
        baseQuery = baseQuery.where(eq(eventsTable.deviceId, did)) as typeof baseQuery;
      }
    }

    const events = await baseQuery;
    res.json(events);
  } catch (err) {
    req.log.error({ err }, "Erro ao listar eventos");
    res.status(500).json({ error: "Erro interno do servidor" });
  }
});

// GET /api/audit-logs
router.get("/audit-logs", requireAuth, async (req: AuthRequest, res) => {
  try {
    const { limit } = req.query as { limit?: string };
    const lim = Math.min(parseInt(limit ?? "100") || 100, 1000);

    const logs = await db.select({
      id: auditLogsTable.id,
      userId: auditLogsTable.userId,
      userName: usersTable.name,
      action: auditLogsTable.action,
      entity: auditLogsTable.entity,
      entityId: auditLogsTable.entityId,
      details: auditLogsTable.details,
      ipAddress: auditLogsTable.ipAddress,
      createdAt: auditLogsTable.createdAt,
    })
      .from(auditLogsTable)
      .leftJoin(usersTable, eq(auditLogsTable.userId, usersTable.id))
      .orderBy(desc(auditLogsTable.createdAt))
      .limit(lim);

    res.json(logs);
  } catch (err) {
    req.log.error({ err }, "Erro ao listar logs de auditoria");
    res.status(500).json({ error: "Erro interno do servidor" });
  }
});

export default router;
