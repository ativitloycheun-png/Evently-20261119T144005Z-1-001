import { and, asc, eq, inArray, ne, sql } from "drizzle-orm";
import type { DB } from "@/db";
import { eventAdmins, events, sessions, users, type Role } from "@/db/schema";
import { conflict, invalid, notFound } from "@/lib/errors";
import { hashPassword } from "@/lib/security";
import { audit } from "./audit";
import { requireRole, type Actor } from "./permissions";

const publicCols = { id: users.id, name: users.name, email: users.email, role: users.role, status: users.status, createdAt: users.createdAt };

export async function listUsers(db: DB, actor: Actor) {
  requireRole(actor, "super_admin");
  const rows = await db.select(publicCols).from(users).orderBy(asc(users.createdAt));
  const assigned = await db.select({ userId: eventAdmins.userId, n: sql<number>`count(*)::int` }).from(eventAdmins).groupBy(eventAdmins.userId);
  const map = new Map(assigned.map((a) => [a.userId, a.n]));
  return rows.map((r) => ({ ...r, eventCount: map.get(r.id) ?? 0 }));
}

export async function createUser(db: DB, actor: Actor, input: { name: string; email: string; password: string; role: Role }) {
  requireRole(actor, "super_admin");
  const email = input.email.trim().toLowerCase();
  const [dup] = await db.select({ id: users.id }).from(users).where(sql`lower(${users.email}) = ${email}`).limit(1);
  if (dup) throw conflict("อีเมลนี้มีผู้ใช้งานแล้ว", { email: "อีเมลนี้มีผู้ใช้งานแล้ว" });
  const [u] = await db.insert(users).values({ name: input.name.trim(), email, role: input.role, passwordHash: await hashPassword(input.password) }).returning(publicCols);
  await audit(db, actor, "user.created", null, { userId: u.id, role: u.role });
  return u;
}

async function activeSuperAdminCountExcluding(db: DB, id: string) {
  const [r] = await db.select({ n: sql<number>`count(*)::int` }).from(users).where(and(eq(users.role, "super_admin"), eq(users.status, "active"), ne(users.id, id)));
  return r.n;
}

export async function updateUser(db: DB, actor: Actor, id: string, patch: { name?: string; role?: Role; status?: "active" | "disabled"; password?: string }) {
  requireRole(actor, "super_admin");
  const [cur] = await db.select().from(users).where(eq(users.id, id)).limit(1);
  if (!cur) throw notFound("ไม่พบผู้ใช้งาน");
  const losesSuper = cur.role === "super_admin" && cur.status === "active" && ((patch.role && patch.role !== "super_admin") || patch.status === "disabled");
  if (losesSuper && (await activeSuperAdminCountExcluding(db, id)) === 0) throw invalid("ต้องมี Super Admin ที่ใช้งานอยู่อย่างน้อย 1 คน");
  const set: Partial<typeof users.$inferInsert> = {};
  if (patch.name !== undefined) set.name = patch.name.trim();
  if (patch.role !== undefined) set.role = patch.role;
  if (patch.status !== undefined) set.status = patch.status;
  if (patch.password !== undefined) set.passwordHash = await hashPassword(patch.password);
  if (Object.keys(set).length === 0) return cur;
  const [u] = await db.update(users).set(set).where(eq(users.id, id)).returning(publicCols);
  // Role/status/password changes take effect immediately: drop existing sessions.
  if (patch.role !== undefined || patch.status === "disabled" || patch.password !== undefined) await db.delete(sessions).where(eq(sessions.userId, id));
  await audit(db, actor, "user.updated", null, { userId: id, fields: Object.keys(patch).filter((k) => k !== "password"), passwordReset: patch.password !== undefined });
  return u;
}

export async function listEventAssignments(db: DB, actor: Actor, eventId: string) {
  requireRole(actor, "super_admin");
  return db.select({ userId: eventAdmins.userId }).from(eventAdmins).where(eq(eventAdmins.eventId, eventId));
}

/** Replace the set of admins assigned to an event. Super admins don't need assignment. */
export async function setEventAdmins(db: DB, actor: Actor, eventId: string, userIds: string[]) {
  requireRole(actor, "super_admin");
  const [ev] = await db.select({ id: events.id }).from(events).where(eq(events.id, eventId)).limit(1);
  if (!ev) throw notFound("ไม่พบ Event");
  const ids = [...new Set(userIds)];
  if (ids.length) {
    const found = await db.select({ id: users.id }).from(users).where(inArray(users.id, ids));
    if (found.length !== ids.length) throw invalid("พบผู้ใช้งานที่ไม่มีอยู่ในระบบ");
  }
  await db.transaction(async (tx) => {
    await tx.delete(eventAdmins).where(eq(eventAdmins.eventId, eventId));
    if (ids.length) await tx.insert(eventAdmins).values(ids.map((userId) => ({ eventId, userId })));
    await audit(tx, actor, "event.admins_set", eventId, { userIds: ids });
  });
}
