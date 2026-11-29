import { and, asc, desc, eq, ilike, inArray, or, sql } from "drizzle-orm";
import type { DB } from "@/db";
import { eventAdmins, events, registrationFields, registrations, surveyResponses, surveys, type EventRow } from "@/db/schema";
import { DEFAULT_FIELDS } from "@/domain/registrationFields";
import { conflict, invalid } from "@/lib/errors";
import type { EventCreateInput, EventUpdateInput } from "@/lib/schemas";
import { slugify } from "@/lib/slug";
import { newToken } from "@/lib/security";
import { THEME_PRESETS } from "@/lib/theme";
import { audit } from "./audit";
import { assertEventAccess, canCreateEvents, type Actor } from "./permissions";
import { forbidden } from "@/lib/errors";

export async function listEvents(db: DB, actor: Actor, opts: { q?: string } = {}) {
  const conds = [];
  if (actor.role !== "super_admin") {
    const mine = db.select({ id: eventAdmins.eventId }).from(eventAdmins).where(eq(eventAdmins.userId, actor.id));
    conds.push(inArray(events.id, mine));
  }
  if (opts.q?.trim()) {
    const like = `%${opts.q.trim().replace(/[%_\\]/g, "\\$&")}%`;
    conds.push(or(ilike(events.name, like), ilike(events.slug, like))!);
  }
  const regs = db.select({ eventId: registrations.eventId, n: sql<number>`count(*)::int`.as("reg_n") }).from(registrations).groupBy(registrations.eventId).as("regs");
  const resp = db
    .select({ eventId: surveys.eventId, n: sql<number>`count(${surveyResponses.id})::int`.as("resp_n") })
    .from(surveys).leftJoin(surveyResponses, eq(surveyResponses.surveyId, surveys.id)).groupBy(surveys.eventId).as("resp");
  return db
    .select({ event: events, registrations: sql<number>`coalesce(${regs.n}, 0)`, responses: sql<number>`coalesce(${resp.n}, 0)` })
    .from(events).leftJoin(regs, eq(regs.eventId, events.id)).leftJoin(resp, eq(resp.eventId, events.id))
    .where(conds.length ? and(...conds) : undefined).orderBy(desc(events.startsAt));
}

export async function getEvent(db: DB, actor: Actor, id: string, access: "view" | "report" | "manage" = "view") {
  return assertEventAccess(db, actor, id, access);
}

async function uniqueSlug(db: DB, base: string): Promise<string> {
  let slug = base;
  for (let i = 0; i < 6; i++) {
    const [hit] = await db.select({ id: events.id }).from(events).where(eq(events.slug, slug)).limit(1);
    if (!hit) return slug;
    slug = `${base}-${newToken().replace(/[^a-z0-9]/gi, "").toLowerCase().slice(0, 4)}`;
  }
  return `${base}-${Date.now().toString(36)}`;
}

export async function createEvent(db: DB, actor: Actor, input: EventCreateInput): Promise<EventRow> {
  if (!canCreateEvents(actor)) throw forbidden("บทบาทของคุณไม่สามารถสร้าง Event ได้");
  const slug = await uniqueSlug(db, slugify(input.name));
  const preset = input.themePreset ?? THEME_PRESETS.find((p) => p.color.toLowerCase() === input.themeColor.toLowerCase())?.key;
  return db.transaction(async (tx) => {
    const [ev] = await tx.insert(events).values({
      name: input.name, slug, description: input.description, location: input.location ?? null,
      startsAt: input.startsAt, endsAt: input.endsAt, themeConfig: { color: input.themeColor, preset }, createdBy: actor.id,
    }).returning();
    await tx.insert(registrationFields).values(DEFAULT_FIELDS.map((f, i) => ({ ...f, eventId: ev.id, sortOrder: i })));
    if (actor.role !== "super_admin") await tx.insert(eventAdmins).values({ eventId: ev.id, userId: actor.id });
    await audit(tx, actor, "event.created", ev.id, { name: ev.name, slug });
    return ev;
  });
}

export async function updateEvent(db: DB, actor: Actor, id: string, patch: EventUpdateInput): Promise<EventRow> {
  const cur = await assertEventAccess(db, actor, id, "manage");
  const startsAt = patch.startsAt ?? cur.startsAt, endsAt = patch.endsAt ?? cur.endsAt;
  if (endsAt <= startsAt) throw invalid("เวลาสิ้นสุดต้องหลังเวลาเริ่มต้น", { endsAt: "เวลาสิ้นสุดต้องหลังเวลาเริ่มต้น" });
  const ro = patch.registrationOpensAt !== undefined ? patch.registrationOpensAt : cur.registrationOpensAt;
  const rc = patch.registrationClosesAt !== undefined ? patch.registrationClosesAt : cur.registrationClosesAt;
  const so = patch.surveyOpensAt !== undefined ? patch.surveyOpensAt : cur.surveyOpensAt;
  const sc = patch.surveyClosesAt !== undefined ? patch.surveyClosesAt : cur.surveyClosesAt;
  if (ro && rc && rc <= ro) throw invalid("เวลาปิดลงทะเบียนต้องหลังเวลาเปิด", { registrationClosesAt: "เวลาปิดต้องหลังเวลาเปิด" });
  if (so && sc && sc <= so) throw invalid("เวลาปิดแบบสอบถามต้องหลังเวลาเปิด", { surveyClosesAt: "เวลาปิดต้องหลังเวลาเปิด" });

  const set: Partial<typeof events.$inferInsert> = { updatedAt: new Date() };
  if (patch.slug !== undefined && patch.slug !== cur.slug) {
    // Printed QR codes embed the slug, so it can only change while nothing has been published.
    if (cur.status !== "draft") throw conflict("เปลี่ยน slug ได้เฉพาะ Event ที่ยังเป็นฉบับร่าง (QR ที่พิมพ์ไปแล้วจะใช้ไม่ได้)", { slug: "เปลี่ยนไม่ได้หลังเผยแพร่" });
    const [hit] = await db.select({ id: events.id }).from(events).where(eq(events.slug, patch.slug)).limit(1);
    if (hit) throw conflict("slug นี้ถูกใช้แล้ว", { slug: "slug นี้ถูกใช้แล้ว" });
    set.slug = patch.slug;
  }
  for (const k of ["name", "description", "location", "status", "duplicatePolicy"] as const) if (patch[k] !== undefined) (set as Record<string, unknown>)[k] = patch[k];
  if (patch.startsAt) set.startsAt = patch.startsAt;
  if (patch.endsAt) set.endsAt = patch.endsAt;
  if (patch.registrationOpensAt !== undefined) set.registrationOpensAt = patch.registrationOpensAt;
  if (patch.registrationClosesAt !== undefined) set.registrationClosesAt = patch.registrationClosesAt;
  if (patch.surveyOpensAt !== undefined) set.surveyOpensAt = patch.surveyOpensAt;
  if (patch.surveyClosesAt !== undefined) set.surveyClosesAt = patch.surveyClosesAt;
  if (patch.themeColor !== undefined || patch.themePreset !== undefined) {
    set.themeConfig = { color: patch.themeColor ?? cur.themeConfig.color, preset: patch.themePreset === undefined ? cur.themeConfig.preset : patch.themePreset ?? undefined };
  }
  if (patch.privacyText !== undefined && patch.privacyText !== cur.privacyText) {
    set.privacyText = patch.privacyText;
    set.consentVersion = cur.consentVersion + 1; // new consent wording = new version recorded on later registrations
  }
  const [ev] = await db.update(events).set(set).where(eq(events.id, id)).returning();
  const changed = Object.keys(patch);
  await audit(db, actor, patch.status && patch.status !== cur.status ? `event.status_${patch.status}` : "event.updated", id, { fields: changed });
  return ev;
}

/** Hard delete is only allowed while the event holds no participant data; otherwise archive it. */
export async function deleteEvent(db: DB, actor: Actor, id: string) {
  const ev = await assertEventAccess(db, actor, id, "manage");
  const [r] = await db.select({ n: sql<number>`count(*)::int` }).from(registrations).where(eq(registrations.eventId, id));
  const [s] = await db
    .select({ n: sql<number>`count(*)::int` }).from(surveyResponses).innerJoin(surveys, eq(surveys.id, surveyResponses.surveyId)).where(eq(surveys.eventId, id));
  if (r.n > 0 || s.n > 0) throw conflict("Event นี้มีข้อมูลผู้ลงทะเบียนหรือคำตอบแล้ว ไม่สามารถลบได้ ให้เก็บเข้าคลังแทน");
  await db.transaction(async (tx) => {
    await tx.delete(events).where(eq(events.id, id));
    await audit(tx, actor, "event.deleted", id, { name: ev.name });
  });
  return ev;
}

export const sortFields = asc(registrationFields.sortOrder);
