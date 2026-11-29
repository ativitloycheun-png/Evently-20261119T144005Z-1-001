import { and, asc, eq, notInArray } from "drizzle-orm";
import type { DB } from "@/db";
import { registrationFields } from "@/db/schema";
import { validateFieldDefs, type FieldDef } from "@/domain/registrationFields";
import { invalid } from "@/lib/errors";
import { audit } from "./audit";
import { assertEventAccess, type Actor } from "./permissions";

export async function getFields(db: DB, actor: Actor, eventId: string) {
  await assertEventAccess(db, actor, eventId, "view");
  return db.select().from(registrationFields).where(eq(registrationFields.eventId, eventId)).orderBy(asc(registrationFields.sortOrder));
}

export async function saveFields(db: DB, actor: Actor, eventId: string, fields: Omit<FieldDef, "sortOrder">[]) {
  await assertEventAccess(db, actor, eventId, "manage");
  const clean = fields.map((f, i) => ({
    ...f,
    label: f.label.trim(),
    options: f.type === "select" || f.type === "radio" ? f.options.map((o) => o.trim()).filter(Boolean) : [],
    sortOrder: i,
  }));
  const problem = validateFieldDefs(clean);
  if (problem) throw invalid(problem);
  await db.transaction(async (tx) => {
    const keys = clean.map((f) => f.key);
    if (keys.length) await tx.delete(registrationFields).where(and(eq(registrationFields.eventId, eventId), notInArray(registrationFields.key, keys)));
    else await tx.delete(registrationFields).where(eq(registrationFields.eventId, eventId));
    for (const f of clean) {
      await tx.insert(registrationFields).values({ ...f, eventId }).onConflictDoUpdate({
        target: [registrationFields.eventId, registrationFields.key],
        set: { label: f.label, type: f.type, options: f.options, config: f.config, required: f.required, enabled: f.enabled, sortOrder: f.sortOrder },
      });
    }
    await audit(tx, actor, "event.fields_saved", eventId, { count: clean.length, enabled: clean.filter((f) => f.enabled).map((f) => f.key) });
  });
  return getFields(db, actor, eventId);
}
