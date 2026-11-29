import { and, desc, eq, gte, inArray, sql } from "drizzle-orm";
import type { DB } from "@/db";
import { registrationFields, registrations, surveyAnswers, surveyResponses, surveys } from "@/db/schema";
import { effectiveStatus } from "@/domain/eventStatus";
import { QUESTION_TYPES, type Summary } from "@/domain/questionTypes";
import { dayKey, TZ } from "@/lib/time";
import { assertEventAccess, type Actor } from "./permissions";
import { listEvents } from "./events";
import { questionIndex } from "./surveys";

// TZ is a compile-time constant (not user input), inlined so SELECT and GROUP BY expressions are identical.
const dayExpr = (col: unknown) => sql<string>`to_char((${col}) at time zone '${sql.raw(TZ)}', 'YYYY-MM-DD')`;

function lastDays(n: number, now: Date) {
  return Array.from({ length: n }, (_, i) => dayKey(new Date(now.getTime() - (n - 1 - i) * 86400000)));
}

export async function dashboardStats(db: DB, actor: Actor, now = new Date()) {
  const rows = await listEvents(db, actor);
  const ids = rows.map((r) => r.event.id);
  const totals = { events: rows.length, registrations: 0, responses: 0, live: 0 };
  for (const r of rows) {
    totals.registrations += Number(r.registrations);
    totals.responses += Number(r.responses);
    if (effectiveStatus(r.event, now) === "live") totals.live++;
  }
  const days = lastDays(7, now);
  const reg = new Map<string, number>(), res = new Map<string, number>();
  if (ids.length) {
    const since = new Date(now.getTime() - 8 * 86400000);
    const d1 = dayExpr(registrations.submittedAt);
    for (const r of await db.select({ d: d1, n: sql<number>`count(*)::int` }).from(registrations).where(and(inArray(registrations.eventId, ids), gte(registrations.submittedAt, since))).groupBy(d1)) reg.set(r.d, r.n);
    const d2 = dayExpr(surveyResponses.submittedAt);
    for (const r of await db.select({ d: d2, n: sql<number>`count(*)::int` }).from(surveyResponses).innerJoin(surveys, eq(surveys.id, surveyResponses.surveyId)).where(and(inArray(surveys.eventId, ids), gte(surveyResponses.submittedAt, since))).groupBy(d2)) res.set(r.d, r.n);
  }
  return {
    totals,
    trend: days.map((d) => ({ day: d, registrations: reg.get(d) ?? 0, responses: res.get(d) ?? 0 })),
    recent: rows.slice(0, 6).map((r) => ({ ...r, status: effectiveStatus(r.event, now) })),
  };
}

export type QuestionReport = { id: string; title: string; type: string; typeLabel: string; summary: Summary };

export async function eventReport(db: DB, actor: Actor, eventId: string, opts: { page?: number; pageSize?: number; fieldKey?: string } = {}, now = new Date()) {
  const ev = await assertEventAccess(db, actor, eventId, "report");
  const page = Math.max(1, opts.page ?? 1), pageSize = Math.min(100, Math.max(5, opts.pageSize ?? 20));
  const fields = await db.select().from(registrationFields).where(eq(registrationFields.eventId, eventId)).orderBy(registrationFields.sortOrder);

  const [{ total }] = await db.select({ total: sql<number>`count(*)::int` }).from(registrations).where(eq(registrations.eventId, eventId));
  const [sv] = await db.select().from(surveys).where(eq(surveys.eventId, eventId)).limit(1);

  // Survey answers → per-question summaries (across all published versions, resolved through snapshots)
  let questions: QuestionReport[] = [];
  let responseCount = 0, linked = 0;
  if (sv) {
    const [c] = await db.select({ n: sql<number>`count(*)::int`, linked: sql<number>`count(${surveyResponses.registrationId})::int` }).from(surveyResponses).where(eq(surveyResponses.surveyId, sv.id));
    responseCount = c.n; linked = c.linked;
    const idx = await questionIndex(db, sv.id);
    const answers = await db.select({ q: surveyAnswers.questionId, a: surveyAnswers.answer }).from(surveyAnswers).innerJoin(surveyResponses, eq(surveyResponses.id, surveyAnswers.responseId)).where(eq(surveyResponses.surveyId, sv.id));
    const grouped = new Map<string, unknown[]>();
    for (const r of answers) (grouped.get(r.q) ?? grouped.set(r.q, []).get(r.q)!).push(r.a);
    questions = idx.order.map((id) => {
      const q = idx.byId.get(id)!;
      return { id, title: q.title, type: q.type, typeLabel: QUESTION_TYPES[q.type].label, summary: QUESTION_TYPES[q.type].summarize(q, grouped.get(id) ?? []) };
    });
  }
  const firstRating = questions.find((q) => q.summary.kind === "rating");
  const avgRating = firstRating && firstRating.summary.kind === "rating" ? firstRating.summary.average : null;

  // Daily registrations (Bangkok days), gaps filled, capped to the most recent 31 days with data
  const d = dayExpr(registrations.submittedAt);
  const perDay = await db.select({ d, n: sql<number>`count(*)::int` }).from(registrations).where(eq(registrations.eventId, eventId)).groupBy(d).orderBy(d);
  let trend: { day: string; count: number }[] = [];
  if (perDay.length) {
    const map = new Map(perDay.map((r) => [r.d, r.n]));
    const end = new Date(`${perDay[perDay.length - 1].d}T00:00:00+07:00`);
    const start = new Date(Math.max(new Date(`${perDay[0].d}T00:00:00+07:00`).getTime(), end.getTime() - 30 * 86400000));
    for (let t = start.getTime(); t <= end.getTime(); t += 86400000) { const k = dayKey(new Date(t)); trend.push({ day: k, count: map.get(k) ?? 0 }); }
  }

  // Breakdown by a choice field (default: first select/radio)
  const choiceFields = fields.filter((f) => f.type === "select" || f.type === "radio");
  const bf = choiceFields.find((f) => f.key === opts.fieldKey) ?? choiceFields[0];
  let breakdown: { label: string; count: number }[] = [];
  if (bf) {
    const v = sql<string>`${registrations.data}->>${bf.key}`;
    const rows = await db.select({ v, n: sql<number>`count(*)::int` }).from(registrations).where(eq(registrations.eventId, eventId)).groupBy(sql`1`); // positional: the key is a bind param, so it can't be repeated in GROUP BY
    const m = new Map(rows.map((r) => [r.v ?? "ไม่ระบุ", r.n]));
    breakdown = [...bf.options.map((o) => ({ label: o, count: m.get(o) ?? 0 })), ...(m.get("ไม่ระบุ") ? [{ label: "ไม่ระบุ", count: m.get("ไม่ระบุ")! }] : [])];
  }

  const rows = await db
    .select({ id: registrations.id, data: registrations.data, submittedAt: registrations.submittedAt, responded: sql<boolean>`exists(select 1 from ${surveyResponses} where ${surveyResponses.registrationId} = ${registrations.id})` })
    .from(registrations).where(eq(registrations.eventId, eventId)).orderBy(desc(registrations.submittedAt)).limit(pageSize).offset((page - 1) * pageSize);

  return {
    event: ev, status: effectiveStatus(ev, now), fields, kpis: { registrations: total, responses: responseCount, linkedResponses: linked, responseRate: total ? Math.round((linked / total) * 1000) / 10 : null, avgRating },
    trend, breakdown, breakdownField: bf ? { key: bf.key, label: bf.label } : null, choiceFields: choiceFields.map((f) => ({ key: f.key, label: f.label })),
    questions, table: { rows, page, pageSize, total, pages: Math.max(1, Math.ceil(total / pageSize)) },
  };
}
