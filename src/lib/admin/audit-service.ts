import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { user } from "@/db/schema/auth";
import { auditLogs } from "@/db/schema/ops";
import { requireAuth } from "@/lib/auth-guard";

export interface AuditLogFilters {
  action?: string;
  entityType?: string;
  userId?: string;
  limit?: number;
}

export async function listAdminAuditLogs(
  filters: AuditLogFilters = {},
  options?: { headers?: Headers },
) {
  await requireAuth({ roles: ["admin"], require2FA: true, headers: options?.headers });

  const conditions = [];
  if (filters.action && filters.action.trim().length > 0) {
    conditions.push(eq(auditLogs.action, filters.action.trim()));
  }
  if (filters.entityType && filters.entityType.trim().length > 0) {
    conditions.push(eq(auditLogs.entityType, filters.entityType.trim()));
  }
  if (filters.userId && filters.userId.trim().length > 0) {
    conditions.push(eq(auditLogs.userId, filters.userId.trim()));
  }

  const safeLimit = Math.min(Math.max(filters.limit ?? 200, 1), 500);

  return db
    .select({
      id: auditLogs.id,
      userId: auditLogs.userId,
      actorName: user.name,
      actorEmail: user.email,
      action: auditLogs.action,
      entityType: auditLogs.entityType,
      entityId: auditLogs.entityId,
      summary: auditLogs.summary,
      createdAt: auditLogs.createdAt,
    })
    .from(auditLogs)
    .leftJoin(user, eq(auditLogs.userId, user.id))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(auditLogs.createdAt))
    .limit(safeLimit);
}
