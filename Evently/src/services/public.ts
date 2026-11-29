import { and, eq } from "drizzle-orm";
import type { DB } from "@/db";
import { events, registrationFields, registrations, surveyAnswers, surveyResponses, surveyVersions, surveys, type SurveySnapshot } from "@/db/schema";
import { registrationWindow, surveyWindow, type WindowState, effectiveStatus } from "@/domain/eventStatus";
import { normalizeEmail, validateRegistration } from "@/domain/registrationFields";
import { validateAnswers } from "@/domain/questionTypes";
import { closed, conflict, invalid, notFound } from "@/lib/errors";

const isUniqueViolation = (e: unknown, constraint: string) => {
  const err = e as { code?: string; constraint?: string; cause?: { code?: string; constraint?: string } };
  const x = err?.cause ?? err;
  return x?.code === "23505" && (x.constraint ?? "").includes(constraint);
};

/** Everything a public page may know about an event. Draft events do not exist publicly. */
export async function getPublicEvent(db: DB, slug: string, now = new Date()) {
  const [ev] = await db.select().from(events).where(eq(events.slug, slug)).limit(1);
  if (!ev || ev.status === "draft") return null;
  const fields = await db.select().from(registrationFields).where(and(eq(registrationFields.eventId, ev.id), eq(registrationFields.enabled, true))).orderBy(registrationFields.sortOrder);
  const [sv] = await db.select().from(surveys).where(eq(surveys.eventId, ev.id)).limit(1);
  const survey = sv && sv.status === "published" && sv.version > 0 ? sv : null;
  const surveyState: WindowState = !survey ? "unavailable" : sv.status !== "published" ? "closed" : surveyWindow(ev, now);
  return {
    event: ev,
    status: effectiveStatus(ev, now),
    fields,
    registration: registrationWindow(ev, now),
    survey: surveyState,
    surveyExists: !!survey,
  };
}

export async function submitRegistration(
  db: DB, slug: string, input: { data: Record<string, unknown>; consent: boolean; website?: string }, now = new Date(),
) {
  const pub = await getPublicEvent(db, slug, now);
  if (!pub) throw notFound("ไม่พบ Event");
  if (input.website) return { registrationId: "ok", participantToken: null as string | null }; // honeypot: pretend success, store nothing
  if (pub.registration === "not_open") throw closed("registration_not_open", "ยังไม่เปิดให้ลงทะเบียน");
  if (pub.registration !== "open") throw closed("registration_closed", "ปิดรับลงทะเบียนแล้ว");
  if (input.consent !== true) throw invalid("ต้องยินยอมการใช้ข้อมูลก่อนลงทะเบียน", { consent: "ต้องยินยอมก่อนลงทะเบียน" });
  const v = validateRegistration(pub.fields, input.data);
  if (!v.ok) throw invalid("กรุณาตรวจสอบข้อมูลที่กรอก", v.errors);

  const emailField = pub.fields.find((f) => f.type === "email");
  const emailValue = emailField ? (v.value[emailField.key] as string | undefined) : undefined;
  const emailNormalized = pub.event.duplicatePolicy === "email" && emailValue ? normalizeEmail(emailValue) : null;
  try {
    const [r] = await db.insert(registrations).values({
      eventId: pub.event.id, data: v.value, emailNormalized, consentVersion: pub.event.consentVersion, submittedAt: now,
    }).returning({ id: registrations.id, token: registrations.participantToken });
    return { registrationId: r.id, participantToken: r.token as string | null };
  } catch (e) {
    // Enforced by a partial unique index, so concurrent double-submits can't slip through a check-then-insert race.
    if (isUniqueViolation(e, "registrations_event_email_uq") && emailField) throw conflict("อีเมลนี้ลงทะเบียนในงานนี้แล้ว", { [emailField.key]: "อีเมลนี้ลงทะเบียนแล้ว" });
    throw e;
  }
}

export async function getPublicSurvey(db: DB, slug: string, now = new Date()) {
  const pub = await getPublicEvent(db, slug, now);
  if (!pub) return null;
  const [sv] = await db.select().from(surveys).where(eq(surveys.eventId, pub.event.id)).limit(1);
  let snapshot: (SurveySnapshot & { version: number }) | null = null;
  if (sv && sv.version > 0) {
    const [ver] = await db.select().from(surveyVersions).where(and(eq(surveyVersions.surveyId, sv.id), eq(surveyVersions.version, sv.version))).limit(1);
    if (ver) snapshot = { ...ver.snapshot, version: ver.version };
  }
  return { ...pub, surveyData: snapshot };
}

export async function submitSurvey(
  db: DB, slug: string,
  input: { answers: Record<string, unknown>; surveyVersion?: number; participantToken?: string | null; website?: string },
  now = new Date(),
) {
  const pub = await getPublicSurvey(db, slug, now);
  if (!pub) throw notFound("ไม่พบ Event");
  if (input.website) return { responseId: "ok" };
  if (!pub.surveyExists || !pub.surveyData) throw closed("survey_unavailable", "แบบสอบถามยังไม่เปิดให้ตอบ");
  if (pub.survey === "not_open") throw closed("survey_not_open", "แบบสอบถามยังไม่เปิดให้ตอบ");
  if (pub.survey !== "open") throw closed("survey_closed", "แบบสอบถามปิดรับคำตอบแล้ว");

  const [sv] = await db.select().from(surveys).where(eq(surveys.eventId, pub.event.id)).limit(1);
  // Validate against the version the participant actually saw (it may differ from the newest if an admin republished meanwhile).
  const wanted = input.surveyVersion ?? sv.version;
  const [ver] = await db.select().from(surveyVersions).where(and(eq(surveyVersions.surveyId, sv.id), eq(surveyVersions.version, wanted))).limit(1);
  if (!ver) throw invalid("ไม่พบแบบสอบถามเวอร์ชันที่ระบุ");
  const v = validateAnswers(ver.snapshot.questions, input.answers);
  if (!v.ok) throw invalid("กรุณาตรวจสอบคำตอบ", v.errors);

  let registrationId: string | null = null;
  if (input.participantToken) {
    const [reg] = await db.select({ id: registrations.id }).from(registrations)
      .where(and(eq(registrations.participantToken, input.participantToken), eq(registrations.eventId, pub.event.id))).limit(1);
    registrationId = reg?.id ?? null; // unknown/foreign token => treated as anonymous, never as an error that leaks info
  }
  try {
    return await db.transaction(async (tx) => {
      const [resp] = await tx.insert(surveyResponses).values({ surveyId: sv.id, surveyVersionId: ver.id, registrationId, submittedAt: now }).returning({ id: surveyResponses.id });
      if (v.answers.length) await tx.insert(surveyAnswers).values(v.answers.map((a) => ({ responseId: resp.id, questionId: a.questionId, answer: a.answer })));
      return { responseId: resp.id };
    });
  } catch (e) {
    if (isUniqueViolation(e, "survey_responses_reg_uq")) throw conflict("คุณตอบแบบสอบถามนี้แล้ว");
    throw e;
  }
}
