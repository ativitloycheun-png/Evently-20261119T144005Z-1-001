import { authed, readJson } from "@/lib/api";
import { userUpdateSchema } from "@/lib/schemas";
import { updateUser } from "@/services/users";

export const PATCH = authed<{ id: string }>(async ({ req, db, actor, params }) => ({ user: await updateUser(db, actor, params.id, await readJson(req, userUpdateSchema)) }));
