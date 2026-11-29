import { authed, readJson } from "@/lib/api";
import { userCreateSchema } from "@/lib/schemas";
import { createUser, listUsers } from "@/services/users";

export const GET = authed(async ({ db, actor }) => ({ users: await listUsers(db, actor) }));
export const POST = authed(async ({ req, db, actor }) => Response.json({ user: await createUser(db, actor, await readJson(req, userCreateSchema)) }, { status: 201 }));
