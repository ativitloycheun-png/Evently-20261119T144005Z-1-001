import { and, eq, gt, sql } from "drizzle-orm";
import type { DB } from "@/db";
import { sessions, users } from "@/db/schema";
import { AppError } from "@/lib/errors";
import { hashPassword, newToken, sha256, verifyPassword } from "@/lib/security";
import { audit } from "./audit";
import type { Actor } from "./permissions";

export const SESSION_TTL_MS = 1000 * 60 * 60 * 12;
// Verified against when the email is unknown, so response time doesn't reveal which emails exist.
let dummyHash: Promise<string> | null = null;

export async function login(db: DB, email: string, password: string, now = new Date()) {
  const [u] = await db.select().from(users).where(sql`lower(${users.email}) = ${email.trim().toLowerCase()}`).limit(1);
  dummyHash ??= hashPassword("not-a-real-password");
  const ok = await verifyPassword(password, u?.passwordHash ?? (await dummyHash));
  if (!u || !ok || u.status !== "active") throw new AppError(401, "bad_credentials", "อีเมลหรือรหัสผ่านไม่ถูกต้อง");
  const token = newToken();
  const expiresAt = new Date(now.getTime() + SESSION_TTL_MS);
  await db.insert(sessions).values({ id: sha256(token), userId: u.id, expiresAt });
  await audit(db, u, "auth.login", null);
  return { token, expiresAt, actor: toActor(u) };
}

const toActor = (u: typeof users.$inferSelect): Actor => ({ id: u.id, role: u.role, name: u.name, email: u.email });

export async function actorFromToken(db: DB, token: string | undefined, now = new Date()): Promise<Actor | null> {
  if (!token) return null;
  const [row] = await db
    .select({ u: users })
    .from(sessions).innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.id, sha256(token)), gt(sessions.expiresAt, now), eq(users.status, "active"))).limit(1);
  return row ? toActor(row.u) : null;
}

export async function logout(db: DB, token: string | undefined) {
  if (token) await db.delete(sessions).where(eq(sessions.id, sha256(token)));
}

export async function changeOwnPassword(db: DB, actor: Actor, current: string, next: string) {
  const [u] = await db.select().from(users).where(eq(users.id, actor.id)).limit(1);
  if (!u || !(await verifyPassword(current, u.passwordHash))) throw new AppError(422, "invalid", "รหัสผ่านปัจจุบันไม่ถูกต้อง", { current: "รหัสผ่านปัจจุบันไม่ถูกต้อง" });
  await db.update(users).set({ passwordHash: await hashPassword(next) }).where(eq(users.id, actor.id));
  await audit(db, actor, "auth.password_changed", null);
}
