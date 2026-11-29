import { authed, readJson } from "@/lib/api";
import { eventUpdateSchema } from "@/lib/schemas";
import { deleteEvent, getEvent, updateEvent } from "@/services/events";

type P = { id: string };
export const GET = authed<P>(async ({ db, actor, params }) => ({ event: await getEvent(db, actor, params.id) }));
export const PATCH = authed<P>(async ({ req, db, actor, params }) => ({ event: await updateEvent(db, actor, params.id, await readJson(req, eventUpdateSchema)) }));
export const DELETE = authed<P>(async ({ db, actor, params }) => { await deleteEvent(db, actor, params.id); return { ok: true }; });
