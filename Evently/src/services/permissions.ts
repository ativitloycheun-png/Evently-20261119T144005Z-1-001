import { and, eq } from "drizzle-orm";
import type { Executor } from "@/db";
import { eventAdmins, events, type EventRow, type Role } from "@/db/schema";
import { forbidden, notFound } from "@/lib/errors";

export type Actor = { id: string; role: Role; name: string; email: string };
/** view = see the event; report = reports + exports; manage = change event, form, survey, QR/media. */
export type Access = "view" | "report" | "manage";

export function requireRole(actor: Actor, ...roles: Role[]): void {
  if (!roles.includes(actor.role)) throw forbidden();
}
export const canCreateEvents = (a: Actor) => a.role === "super_admin" || a.role === "event_manager";

/**
 * Single authorisation gate for everything event-scoped.
 * - super_admin: all events, all access levels
 * - event_manager: assigned events only; view/report/manage
 * - report_viewer: assigned events only; view/report (read-only)
 */
export async function assertEventAccess(db: Executor, actor: Actor, eventId: string, access: Access): Promise<EventRow> {
  const [ev] = await db.select().from(events).where(eq(events.id, eventId)).limit(1);
  if (!ev) throw notFound("ไม่พบ Event");
  if (actor.role === "super_admin") return ev;
  const [assigned] = await db.select().from(eventAdmins).where(and(eq(eventAdmins.eventId, eventId), eq(eventAdmins.userId, actor.id))).limit(1);
  if (!assigned) throw forbidden("คุณไม่ได้รับมอบหมายให้ดูแล Event นี้");
  if (access === "manage" && actor.role !== "event_manager") throw forbidden();
  return ev;
}
