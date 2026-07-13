import { db } from "@workspace/db";
import { auditLogsTable } from "@workspace/db/schema";
import type { AuthRequest } from "./auth";

export async function logAudit(
  req: AuthRequest,
  action: string,
  entity: string,
  entityId: number | null,
  details: string,
): Promise<void> {
  try {
    await db.insert(auditLogsTable).values({
      userId: req.user?.userId ?? null,
      action,
      entity,
      entityId: entityId ?? null,
      details,
      ipAddress: req.ip ?? null,
    });
  } catch {
    // Non-fatal — audit failures must not break main flow
  }
}
