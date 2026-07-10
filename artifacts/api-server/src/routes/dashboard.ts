import { Router } from "express";
import { db } from "@workspace/db";
import { devicesTable, metricsTable, alertEventsTable, eventsTable } from "@workspace/db/schema";
import { eq, sql, count, isNull, desc } from "drizzle-orm";
import { requireAuth } from "../lib/auth";

const router = Router();

// GET /api/dashboard/stats
router.get("/dashboard/stats", requireAuth, async (req, res) => {
  try {
    // Device counts
    const [deviceStats] = await db.select({
      total: count(),
      online: sql<number>`count(*) filter (where status = 'online')`.mapWith(Number),
      offline: sql<number>`count(*) filter (where status = 'offline')`.mapWith(Number),
    }).from(devicesTable);

    // Active alerts (not resolved)
    const [alertStats] = await db.select({ count: count() })
      .from(alertEventsTable)
      .where(isNull(alertEventsTable.resolvedAt));

    // Recent events (last 24h)
    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const [eventStats] = await db.select({ count: count() })
      .from(eventsTable)
      .where(sql`created_at > ${yesterday}`);

    // Average metrics from latest readings per device
    const avgMetrics = await db.select({
      avgCpu: sql<number>`avg(cpu_usage)`.mapWith(Number),
      avgMemory: sql<number>`avg(memory_usage)`.mapWith(Number),
      avgDisk: sql<number>`avg(disk_usage)`.mapWith(Number),
    }).from(
      db.select({
        cpuUsage: metricsTable.cpuUsage,
        memoryUsage: metricsTable.memoryUsage,
        diskUsage: metricsTable.diskUsage,
        rn: sql<number>`row_number() over (partition by device_id order by timestamp desc)`.as("rn"),
      }).from(metricsTable).as("ranked")
    ).where(sql`rn = 1`);

    // Devices by OS
    const osCounts = await db.select({
      os: devicesTable.os,
      count: count(),
    }).from(devicesTable)
      .where(sql`os is not null`)
      .groupBy(devicesTable.os);

    res.json({
      totalDevices: deviceStats?.total ?? 0,
      onlineDevices: deviceStats?.online ?? 0,
      offlineDevices: deviceStats?.offline ?? 0,
      activeAlerts: alertStats?.count ?? 0,
      recentEvents: eventStats?.count ?? 0,
      avgCpuUsage: avgMetrics[0]?.avgCpu ?? null,
      avgMemoryUsage: avgMetrics[0]?.avgMemory ?? null,
      avgDiskUsage: avgMetrics[0]?.avgDisk ?? null,
      devicesByOs: osCounts.map(r => ({
        os: r.os ?? "Desconhecido",
        count: r.count,
      })),
    });
  } catch (err) {
    req.log.error({ err }, "Erro ao buscar estatísticas");
    res.status(500).json({ error: "Erro interno do servidor" });
  }
});

export default router;
