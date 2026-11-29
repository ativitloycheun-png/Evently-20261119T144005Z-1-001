import { authed, readJson } from "@/lib/api";
import { eventCreateSchema } from "@/lib/schemas";
import { createEvent, listEvents } from "@/services/events";

export const GET = authed(async ({ req, db, actor }) => {
  const rows = await listEvents(db, actor, { q: req.nextUrl.searchParams.get("q") ?? undefined });
  return { events: rows };
});
export const POST = authed(async ({ req, db, actor }) => {
  const input = await readJson(req, eventCreateSchema);
  const ev = await createEvent(db, actor, input);
  return Response.json({ event: ev }, { status: 201 });
});
