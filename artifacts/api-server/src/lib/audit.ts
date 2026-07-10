import { db } from "@workspace/db";
import { auditLogsTable } from "@workspace/db/schema";
import type { AuthRequest } from "./auth";

export async function logAudit(
  req: AuthRequest,
  action: string,
  entity?: string,
  entityId?: number,
  details?: string,
): Promise<void> {
  try {
    await db.insert(auditLogsTable).values({
      userId: req.user?.userId ?? null,
      action,
      entity: entity ?? null,
      entityId: entityId ?? null,
      details: details ?? null,
      ipAddress: req.ip ?? req.socket.remoteAddress ?? null,
    });
  } catch {
    // Audit log failure should not break the main operation
  }
}
