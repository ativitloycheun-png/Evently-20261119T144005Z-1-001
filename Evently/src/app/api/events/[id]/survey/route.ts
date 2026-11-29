import { z } from "zod";
import { authed, readJson } from "@/lib/api";
import { surveySaveSchema } from "@/lib/schemas";
import { getSurveyForEdit, publishSurvey, saveSurveyDraft, setSurveyOpen } from "@/services/surveys";

type P = { id: string };
export const GET = authed<P>(async ({ db, actor, params }) => getSurveyForEdit(db, actor, params.id));
export const PUT = authed<P>(async ({ req, db, actor, params }) => saveSurveyDraft(db, actor, params.id, await readJson(req, surveySaveSchema)));
export const POST = authed<P>(async ({ req, db, actor, params }) => {
  const { action } = await readJson(req, z.object({ action: z.enum(["publish", "close", "reopen"]) }));
  if (action === "publish") return publishSurvey(db, actor, params.id);
  return setSurveyOpen(db, actor, params.id, action === "reopen");
});
