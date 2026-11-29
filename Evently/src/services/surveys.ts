import { asc, desc, eq, inArray, sql } from "drizzle-orm";
import type { DB } from "@/db";
import { surveyQuestions, surveyResponses, surveyVersions, surveys, type SurveySnapshot } from "@/db/schema";
import { validateSurveyForPublish, type QuestionDef } from "@/domain/questionTypes";
import { conflict, invalid } from "@/lib/errors";
import { audit } from "./audit";
import { assertEventAccess, type Actor } from "./permissions";

/** Key-order-independent serialisation (Postgres jsonb does not preserve key order). */
const canon = (v: unknown): string =>
  Array.isArray(v) ? `[${v.map(canon).join(",")}]` : v && typeof v === "object" ? `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${canon((v as Record<string, unknown>)[k])}`).join(",")}}` : JSON.stringify(v);

type SaveInput = { title: string; description: string; questions: QuestionDef[] };

const toQuestion = (q: typeof surveyQuestions.$inferSelect): QuestionDef => ({
  id: q.id, type: q.type, title: q.title, description: q.description, required: q.required, options: q.options, config: q.config,
});

/** Normalise before storing/snapshotting: only choice types keep options, only rating keeps scaleMax. */
function normalise(q: QuestionDef): QuestionDef {
  const choice = q.type === "single_choice" || q.type === "multiple_choice";
  return { ...q, options: choice ? q.options.map((o) => o.trim()).filter(Boolean) : [], config: q.type === "rating" ? { scaleMax: q.config.scaleMax ?? 5 } : {} };
}

export async function getSurveyForEdit(db: DB, actor: Actor, eventId: string) {
  const ev = await assertEventAccess(db, actor, eventId, "manage");
  let [s] = await db.select().from(surveys).where(eq(surveys.eventId, eventId)).limit(1);
  if (!s) {
    // Race-safe lazy create: the unique(event_id) index makes a concurrent second insert a no-op.
    await db.insert(surveys).values({ eventId, title: `แบบสอบถาม ${ev.name}`.slice(0, 160) }).onConflictDoNothing();
    [s] = await db.select().from(surveys).where(eq(surveys.eventId, eventId)).limit(1);
  }
  const questions = (await db.select().from(surveyQuestions).where(eq(surveyQuestions.surveyId, s.id)).orderBy(asc(surveyQuestions.sortOrder))).map(toQuestion);
  const [latest] = await db.select().from(surveyVersions).where(eq(surveyVersions.surveyId, s.id)).orderBy(desc(surveyVersions.version)).limit(1);
  const [rc] = await db.select({ n: sql<number>`count(*)::int` }).from(surveyResponses).where(eq(surveyResponses.surveyId, s.id));
  const current: SurveySnapshot = { title: s.title, description: s.description, questions: questions.map(normalise) };
  return { survey: s, questions, event: ev, responseCount: rc.n, hasUnpublishedChanges: !latest || canon(latest.snapshot) !== canon(current) };
}

export async function saveSurveyDraft(db: DB, actor: Actor, eventId: string, input: SaveInput) {
  const { survey } = await getSurveyForEdit(db, actor, eventId);
  const qs = input.questions.map(normalise);
  if (new Set(qs.map((q) => q.id)).size !== qs.length) throw invalid("พบรหัสคำถามซ้ำ");
  try {
    await db.transaction(async (tx) => {
      await tx.update(surveys).set({ title: input.title, description: input.description, updatedAt: new Date() }).where(eq(surveys.id, survey.id));
      await tx.delete(surveyQuestions).where(eq(surveyQuestions.surveyId, survey.id));
      if (qs.length) await tx.insert(surveyQuestions).values(qs.map((q, i) => ({ ...q, surveyId: survey.id, sortOrder: i })));
      await audit(tx, actor, "survey.saved", eventId, { questions: qs.length });
    });
  } catch (e) {
    if ((e as { code?: string }).code === "23505") throw conflict("รหัสคำถามชนกับแบบสอบถามอื่น");
    throw e;
  }
  return getSurveyForEdit(db, actor, eventId);
}

export async function publishSurvey(db: DB, actor: Actor, eventId: string) {
  const { survey, questions } = await getSurveyForEdit(db, actor, eventId);
  const qs = questions.map(normalise);
  const problems = validateSurveyForPublish({ title: survey.title, questions: qs });
  if (problems.length) throw invalid(`ยังเผยแพร่ไม่ได้: ${problems[0]}`, Object.fromEntries(problems.map((p, i) => [`problem${i}`, p])));
  const version = survey.version + 1;
  await db.transaction(async (tx) => {
    await tx.insert(surveyVersions).values({ surveyId: survey.id, version, snapshot: { title: survey.title, description: survey.description, questions: qs } });
    await tx.update(surveys).set({ status: "published", version, publishedAt: new Date(), updatedAt: new Date() }).where(eq(surveys.id, survey.id));
    await audit(tx, actor, "survey.published", eventId, { version });
  });
  return getSurveyForEdit(db, actor, eventId);
}

export async function setSurveyOpen(db: DB, actor: Actor, eventId: string, open: boolean) {
  const { survey } = await getSurveyForEdit(db, actor, eventId);
  if (open && survey.version === 0) throw conflict("ต้องเผยแพร่แบบสอบถามก่อน");
  if (!open && survey.status !== "published") throw conflict("แบบสอบถามยังไม่ได้เปิดรับคำตอบ");
  await db.update(surveys).set({ status: open ? "published" : "closed", updatedAt: new Date() }).where(eq(surveys.id, survey.id));
  await audit(db, actor, open ? "survey.reopened" : "survey.closed", eventId, {});
  return getSurveyForEdit(db, actor, eventId);
}

/** Resolve the question definitions for *every* version of a survey (latest title wins), for reports/exports. */
export async function questionIndex(db: DB, surveyId: string) {
  const versions = await db.select().from(surveyVersions).where(eq(surveyVersions.surveyId, surveyId)).orderBy(desc(surveyVersions.version));
  const byId = new Map<string, QuestionDef>();
  const order: string[] = [];
  for (const v of versions) for (const q of v.snapshot.questions) if (!byId.has(q.id)) { byId.set(q.id, q); order.push(q.id); }
  // present in the order of the latest version first
  return { byId, order, versions };
}

/** One row per event the actor can see, with its survey state (for the Surveys list page). */
export async function surveyOverview(db: DB, rows: { event: { id: string } }[]) {
  const ids = rows.map((r) => r.event.id);
  if (!ids.length) return new Map<string, { status: string; version: number; responses: number }>();
  const res = await db
    .select({ eventId: surveys.eventId, status: surveys.status, version: surveys.version, responses: sql<number>`(select count(*)::int from ${surveyResponses} r where r.survey_id = ${surveys.id})` })
    .from(surveys).where(inArray(surveys.eventId, ids));
  return new Map(res.map((r) => [r.eventId, { status: r.status as string, version: r.version, responses: r.responses }]));
}
