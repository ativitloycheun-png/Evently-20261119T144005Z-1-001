import { z } from "zod";
import { authed, readJson } from "@/lib/api";
import { listEventAssignments, setEventAdmins } from "@/services/users";

type P = { id: string };
export const GET = authed<P>(async ({ db, actor, params }) => ({ userIds: (await listEventAssignments(db, actor, params.id)).map((r) => r.userId) }));
export const PUT = authed<P>(async ({ req, db, actor, params }) => {
  const { userIds } = await readJson(req, z.object({ userIds: z.array(z.uuid()).max(500) }));
  await setEventAdmins(db, actor, params.id, userIds);
  return { ok: true };
});
