import { sql } from "drizzle-orm";
import { createDb, type DB } from "@/db";
import { runMigrations } from "@/db/migrate";
import type { Role } from "@/db/schema";
import { createEvent, updateEvent } from "@/services/events";
import type { Actor } from "@/services/permissions";
import { createUser } from "@/services/users";
import { hashPassword } from "@/lib/security";
import { users } from "@/db/schema";
import { resetRateLimits } from "@/lib/rate-limit";

let ctx: ReturnType<typeof createDb> | null = null;
export async function testDb(): Promise<DB> {
  if (!ctx) { ctx = createDb(process.env.TEST_DATABASE_URL!); await runMigrations(ctx.db); }
  return ctx.db;
}
export async function resetDb(db: DB) {
  resetRateLimits();
  await db.execute(sql`truncate table audit_logs, survey_answers, survey_responses, survey_versions, survey_questions, surveys, registrations, registration_fields, event_admins, events, sessions, users restart identity cascade`);
}
export const T = (iso: string) => new Date(iso);

let n = 0;
export async function mkUser(db: DB, role: Role, name = `${role}-${++n}`): Promise<Actor> {
  const [u] = await db.insert(users).values({ name, email: `${name}@t.test`, role, passwordHash: await hashPassword("password-123456") }).returning();
  return { id: u.id, role: u.role, name: u.name, email: u.email };
}
/** A published event running 2026-10-20 → 2026-10-22 (Bangkok), created by `actor`. */
export async function mkEvent(db: DB, actor: Actor, over: { name?: string; publish?: boolean } = {}) {
  const ev = await createEvent(db, actor, { name: over.name ?? "Creative Expo", description: "d", startsAt: T("2026-10-20T02:00:00Z"), endsAt: T("2026-10-22T10:00:00Z"), themeColor: "#6558e8" });
  return over.publish === false ? ev : updateEvent(db, actor, ev.id, { status: "published" });
}
export { createUser };
