import { createServer } from "http";
import app from "./app";
import { setupWebSocket } from "./lib/websocket";
import { logger } from "./lib/logger";

const rawPort = process.env["PORT"];

if (!rawPort) {
  throw new Error(
    "PORT environment variable is required but was not provided.",
  );
}

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

const server = createServer(app);

// Setup WebSocket at /api/ws
setupWebSocket(server);

server.listen(port, (err?: Error) => {
  if (err) {
    logger.error({ err }, "Erro ao iniciar servidor");
    process.exit(1);
  }
  logger.info({ port }, "Servidor RMM iniciado");
});

// Mark offline devices that haven't sent heartbeat in 2 minutes
const OFFLINE_THRESHOLD_MS = 2 * 60 * 1000;

async function checkOfflineDevices() {
  try {
    const { db } = await import("@workspace/db");
    const { devicesTable, eventsTable } = await import("@workspace/db/schema");
    const { eq, lt, and, sql } = await import("drizzle-orm");
    const { broadcast } = await import("./lib/websocket");

    const threshold = new Date(Date.now() - OFFLINE_THRESHOLD_MS);

    // Find online devices that haven't sent heartbeat recently
    const stale = await db.select({ id: devicesTable.id, hostname: devicesTable.hostname })
      .from(devicesTable)
      .where(
        and(
          eq(devicesTable.status, "online"),
          lt(devicesTable.lastSeen, threshold),
        )
      );

    for (const device of stale) {
      await db.update(devicesTable)
        .set({ status: "offline", updatedAt: new Date() })
        .where(eq(devicesTable.id, device.id));

      await db.insert(eventsTable).values({
        deviceId: device.id,
        type: "device.offline",
        message: `Dispositivo ${device.hostname} ficou offline (sem heartbeat)`,
      });

      broadcast("device:status", { deviceId: device.id, status: "offline" });
      logger.info({ deviceId: device.id }, "Dispositivo marcado como offline");
    }
  } catch (err) {
    logger.error({ err }, "Erro ao verificar dispositivos offline");
  }
}

// Run offline check every minute
setInterval(checkOfflineDevices, 60 * 1000);
