import { publicRoute, readJson } from "@/lib/api";
import { registerSubmitSchema } from "@/lib/schemas";
import { submitRegistration } from "@/services/public";

export const POST = publicRoute<{ slug: string }>("register", 20, 10 * 60_000, async ({ req, db, params }) => {
  const body = await readJson(req, registerSubmitSchema);
  const r = await submitRegistration(db, params.slug, body);
  return Response.json({ ok: true, participantToken: r.participantToken }, { status: 201 });
});
