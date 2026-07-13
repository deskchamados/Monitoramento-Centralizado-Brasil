import { WebSocketServer, WebSocket } from "ws";
import type { Server } from "http";
import type { IncomingMessage } from "http";
import { logger } from "./logger";
import { verifyToken } from "./auth";

let wss: WebSocketServer | null = null;

function extractTokenFromRequest(req: IncomingMessage): string | null {
  // Try Authorization header first (for native WS clients)
  const authHeader = req.headers["authorization"];
  if (authHeader?.startsWith("Bearer ")) {
    return authHeader.slice(7);
  }

  // Try query string token (for browser WebSocket which can't set custom headers)
  const url = new URL(req.url ?? "", "http://localhost");
  const tokenParam = url.searchParams.get("token");
  return tokenParam ?? null;
}

export function setupWebSocket(server: Server): WebSocketServer {
  wss = new WebSocketServer({ server, path: "/api/ws" });

  wss.on("connection", (ws, req) => {
    const ip = req.socket.remoteAddress;

    // Authenticate the WebSocket connection
    const token = extractTokenFromRequest(req);
    if (!token) {
      logger.warn({ ip }, "WebSocket rejected: no token provided");
      ws.close(1008, "Authentication required");
      return;
    }

    try {
      const user = verifyToken(token);
      logger.info({ ip, userId: user.userId, username: user.username }, "WebSocket client authenticated");

      ws.on("error", (err) => {
        logger.error({ err }, "WebSocket error");
      });

      ws.on("close", () => {
        logger.info({ ip, userId: user.userId }, "WebSocket client disconnected");
      });

      // Send welcome message
      ws.send(JSON.stringify({ type: "connected", message: "Conectado ao servidor RMM" }));
    } catch {
      logger.warn({ ip }, "WebSocket rejected: invalid token");
      ws.close(1008, "Invalid or expired token");
    }
  });

  logger.info("WebSocket server initialized at /api/ws");
  return wss;
}

export function broadcast(event: string, data: unknown): void {
  if (!wss) return;

  const message = JSON.stringify({ type: event, data, timestamp: new Date().toISOString() });
  let sent = 0;

  wss.clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(message);
      sent++;
    }
  });

  if (sent > 0) {
    logger.info({ event, clients: sent }, "WebSocket broadcast sent");
  }
}

export function getConnectedClients(): number {
  if (!wss) return 0;
  let count = 0;
  wss.clients.forEach((c) => {
    if (c.readyState === WebSocket.OPEN) count++;
  });
  return count;
}
