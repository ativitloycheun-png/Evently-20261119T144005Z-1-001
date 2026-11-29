import { authed, readJson } from "@/lib/api";
import { fieldsSchema } from "@/lib/schemas";
import { getFields, saveFields } from "@/services/fields";

type P = { id: string };
export const GET = authed<P>(async ({ db, actor, params }) => ({ fields: await getFields(db, actor, params.id) }));
export const PUT = authed<P>(async ({ req, db, actor, params }) => ({ fields: await saveFields(db, actor, params.id, (await readJson(req, fieldsSchema)).fields) }));
