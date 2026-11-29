import { publicRoute, readJson } from "@/lib/api";
import { surveySubmitSchema } from "@/lib/schemas";
import { submitSurvey } from "@/services/public";

export const POST = publicRoute<{ slug: string }>("survey", 30, 10 * 60_000, async ({ req, db, params }) => {
  const body = await readJson(req, surveySubmitSchema);
  await submitSurvey(db, params.slug, body);
  return Response.json({ ok: true }, { status: 201 });
});
