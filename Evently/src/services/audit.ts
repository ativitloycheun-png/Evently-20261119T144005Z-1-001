import { desc, eq } from "drizzle-orm";
import type { Executor } from "@/db";
import { auditLogs, users } from "@/db/schema";
import type { Actor } from "./permissions";
import { requireRole } from "./permissions";

export async function audit(db: Executor, actor: Pick<Actor, "id"> | null, action: string, eventId: string | null, metadata: Record<string, unknown> = {}) {
  await db.insert(auditLogs).values({ userId: actor?.id ?? null, eventId, action, metadata });
}

export async function listAuditLogs(db: Executor, actor: Actor, limit = 30) {
  requireRole(actor, "super_admin");
  return db
    .select({ id: auditLogs.id, action: auditLogs.action, eventId: auditLogs.eventId, metadata: auditLogs.metadata, createdAt: auditLogs.createdAt, userName: users.name })
    .from(auditLogs).leftJoin(users, eq(users.id, auditLogs.userId)).orderBy(desc(auditLogs.createdAt)).limit(limit);
}
