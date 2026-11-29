import { eq } from "drizzle-orm";
import type { DB } from "@/db";
import { events } from "@/db/schema";
import { conflict, invalid } from "@/lib/errors";
import { audit } from "./audit";
import { assertEventAccess, type Actor } from "./permissions";
import { assertImage, getStorage } from "./storage";

export const MAX_BANNERS = 6;

export async function setLogo(db: DB, actor: Actor, eventId: string, data: Buffer) {
  const ev = await assertEventAccess(db, actor, eventId, "manage");
  const ext = assertImage(data);
  const url = await getStorage().save(data, ext);
  await db.update(events).set({ logoUrl: url, updatedAt: new Date() }).where(eq(events.id, eventId));
  if (ev.logoUrl) await getStorage().remove(ev.logoUrl);
  await audit(db, actor, "event.logo_set", eventId, {});
  return url;
}
export async function removeLogo(db: DB, actor: Actor, eventId: string) {
  const ev = await assertEventAccess(db, actor, eventId, "manage");
  await db.update(events).set({ logoUrl: null, updatedAt: new Date() }).where(eq(events.id, eventId));
  if (ev.logoUrl) await getStorage().remove(ev.logoUrl);
  await audit(db, actor, "event.logo_removed", eventId, {});
}
export async function addBanner(db: DB, actor: Actor, eventId: string, data: Buffer, alt: string) {
  const ev = await assertEventAccess(db, actor, eventId, "manage");
  if (ev.bannerConfig.length >= MAX_BANNERS) throw conflict(`เพิ่มภาพโฆษณาได้สูงสุด ${MAX_BANNERS} ภาพ`);
  const ext = assertImage(data);
  const url = await getStorage().save(data, ext);
  await db.update(events).set({ bannerConfig: [...ev.bannerConfig, { url, alt: alt.slice(0, 160) }], updatedAt: new Date() }).where(eq(events.id, eventId));
  await audit(db, actor, "event.banner_added", eventId, {});
  return url;
}
export async function removeBanner(db: DB, actor: Actor, eventId: string, index: number) {
  const ev = await assertEventAccess(db, actor, eventId, "manage");
  const b = ev.bannerConfig[index];
  if (!b) throw invalid("ไม่พบภาพที่ต้องการลบ");
  await db.update(events).set({ bannerConfig: ev.bannerConfig.filter((_, i) => i !== index), updatedAt: new Date() }).where(eq(events.id, eventId));
  await getStorage().remove(b.url);
  await audit(db, actor, "event.banner_removed", eventId, {});
}
