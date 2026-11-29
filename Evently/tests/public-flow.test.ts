import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import ExcelJS from "exceljs";
import { eq } from "drizzle-orm";
import type { DB } from "@/db";
import { auditLogs, registrations, surveyResponses } from "@/db/schema";
import { updateEvent, deleteEvent } from "@/services/events";
import { saveFields } from "@/services/fields";
import { getPublicSurvey, submitRegistration, submitSurvey } from "@/services/public";
import { publishSurvey, saveSurveyDraft, setSurveyOpen } from "@/services/surveys";
import { eventReport, dashboardStats } from "@/services/reports";
import { registrationsTable, surveyTable, tableToCsv, tableToXlsx } from "@/services/exports";
import { eventUrls, qrPng, qrSvg } from "@/services/qr";
import { mkEvent, mkUser, resetDb, T, testDb } from "./helpers";
import { randomUUID } from "node:crypto";

let db: DB;
beforeAll(async () => { db = await testDb(); });
beforeEach(() => resetDb(db));
const DURING = T("2026-10-21T03:00:00Z");
const reg = (over: Record<string, unknown> = {}) => ({ data: { full_name: "สมชาย ใจดี", email: "Somchai@Example.com", faculty: "บริหารธุรกิจ", gender: "ชาย", age: 20, ...over }, consent: true });

describe("registration (public)", () => {
  it("stores validated data with the consent version, only while the window is open", async () => {
    const mgr = await mkUser(db, "event_manager");
    const ev = await mkEvent(db, mgr);
    const r = await submitRegistration(db, ev.slug, reg(), DURING);
    const [row] = await db.select().from(registrations).where(eq(registrations.id, r.registrationId));
    expect(row).toMatchObject({ consentVersion: 1, emailNormalized: "somchai@example.com" });
    await expect(submitRegistration(db, ev.slug, reg({ email: "late@x.co" }), T("2026-10-23T00:00:00Z"))).rejects.toMatchObject({ status: 403, code: "registration_closed" });
    await updateEvent(db, mgr, ev.id, { registrationOpensAt: T("2026-12-01T00:00:00Z"), registrationClosesAt: T("2026-12-05T00:00:00Z") });
    await expect(submitRegistration(db, ev.slug, reg({ email: "early@x.co" }), DURING)).rejects.toMatchObject({ code: "registration_not_open" });
  });
  it("draft and archived events do not accept registrations", async () => {
    const mgr = await mkUser(db, "event_manager");
    const draft = await mkEvent(db, mgr, { publish: false });
    await expect(submitRegistration(db, draft.slug, reg(), DURING)).rejects.toMatchObject({ status: 404 });
    const ev = await mkEvent(db, mgr, { name: "Second" });
    await updateEvent(db, mgr, ev.id, { status: "archived" });
    await expect(submitRegistration(db, ev.slug, reg(), DURING)).rejects.toMatchObject({ status: 403 });
  });
  it("requires consent and valid fields; reports field-level errors", async () => {
    const mgr = await mkUser(db, "event_manager");
    const ev = await mkEvent(db, mgr);
    await expect(submitRegistration(db, ev.slug, { ...reg(), consent: false as unknown as boolean }, DURING)).rejects.toMatchObject({ status: 422 });
    const e = await submitRegistration(db, ev.slug, reg({ email: "bad" }), DURING).catch((x) => x);
    expect(e).toMatchObject({ status: 422, fields: { email: expect.any(String) } });
  });
  it("blocks duplicate email per event (case-insensitive) — even under concurrent submits — but not across events or when policy is none", async () => {
    const mgr = await mkUser(db, "event_manager");
    const ev = await mkEvent(db, mgr), ev2 = await mkEvent(db, mgr, { name: "Another" });
    const results = await Promise.allSettled([1, 2, 3, 4].map(() => submitRegistration(db, ev.slug, reg(), DURING)));
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const rej = results.find((r) => r.status === "rejected") as PromiseRejectedResult;
    expect(rej.reason).toMatchObject({ status: 409, fields: { email: expect.any(String) } });
    await expect(submitRegistration(db, ev2.slug, reg(), DURING)).resolves.toBeTruthy();
    await updateEvent(db, mgr, ev2.id, { duplicatePolicy: "none" });
    await submitRegistration(db, ev2.slug, reg(), DURING);
    await expect(submitRegistration(db, ev2.slug, reg(), DURING)).resolves.toBeTruthy();
  });
  it("renders only enabled fields from config; disabled required fields no longer block", async () => {
    const mgr = await mkUser(db, "event_manager");
    const ev = await mkEvent(db, mgr);
    await saveFields(db, mgr, ev.id, [
      { key: "full_name", label: "ชื่อ", type: "text", options: [], config: {}, required: true, enabled: true },
      { key: "email", label: "อีเมล", type: "email", options: [], config: {}, required: true, enabled: false },
      { key: "dept", label: "แผนก", type: "select", options: ["HR", "IT"], config: {}, required: true, enabled: true },
    ]);
    await expect(submitRegistration(db, ev.slug, { data: { full_name: "A" }, consent: true }, DURING)).rejects.toMatchObject({ fields: { dept: expect.any(String) } });
    const ok = await submitRegistration(db, ev.slug, { data: { full_name: "A", dept: "IT", email: "ignored@x.co" }, consent: true }, DURING);
    const [row] = await db.select().from(registrations).where(eq(registrations.id, ok.registrationId));
    expect(row.data).toEqual({ full_name: "A", dept: "IT" });
    expect(row.emailNormalized).toBeNull();
  });
  it("honeypot submissions are silently dropped", async () => {
    const mgr = await mkUser(db, "event_manager");
    const ev = await mkEvent(db, mgr);
    await submitRegistration(db, ev.slug, { ...reg(), website: "http://spam" }, DURING);
    expect(await db.select().from(registrations)).toHaveLength(0);
  });
  it("bumps consent version when privacy text changes; slug/delete rules protect printed QR and data", async () => {
    const mgr = await mkUser(db, "event_manager");
    const ev = await mkEvent(db, mgr);
    await updateEvent(db, mgr, ev.id, { privacyText: "ข้อความยินยอมฉบับใหม่ที่ปรับปรุง" });
    const r = await submitRegistration(db, ev.slug, reg(), DURING);
    const [row] = await db.select().from(registrations).where(eq(registrations.id, r.registrationId));
    expect(row.consentVersion).toBe(2);
    await expect(updateEvent(db, mgr, ev.id, { slug: "new-slug" })).rejects.toMatchObject({ status: 409 });
    await expect(deleteEvent(db, mgr, ev.id)).rejects.toMatchObject({ status: 409 });
    const empty = await mkEvent(db, mgr, { name: "Empty", publish: false });
    await expect(updateEvent(db, mgr, empty.id, { slug: "empty-renamed" })).resolves.toMatchObject({ slug: "empty-renamed" });
    await expect(deleteEvent(db, mgr, empty.id)).resolves.toBeTruthy();
  });
});

const surveyInput = {
  title: "แบบประเมิน", description: "",
  questions: [
    { id: randomUUID(), type: "rating" as const, title: "ภาพรวม", description: "", required: true, options: [], config: { scaleMax: 5 } },
    { id: randomUUID(), type: "single_choice" as const, title: "รู้จักงานจาก", description: "", required: true, options: ["Social", "เพื่อน"], config: {} },
    { id: randomUUID(), type: "multiple_choice" as const, title: "สนใจ", description: "", required: false, options: ["A", "B", "C"], config: {} },
    { id: randomUUID(), type: "yes_no" as const, title: "จะมาอีก?", description: "", required: false, options: [], config: {} },
    { id: randomUUID(), type: "long_text" as const, title: "ข้อเสนอแนะ", description: "", required: false, options: [], config: {} },
  ],
};
const answersFor = (qs: typeof surveyInput.questions, rating: number) => ({ [qs[0].id]: rating, [qs[1].id]: "Social", [qs[2].id]: ["A", "B"], [qs[3].id]: true, [qs[4].id]: "ดีมาก" });

describe("survey builder, versions and responses", () => {
  it("cannot be answered until published; publish validates; unpublished-changes flag", async () => {
    const mgr = await mkUser(db, "event_manager");
    const ev = await mkEvent(db, mgr);
    await expect(publishSurvey(db, mgr, ev.id)).rejects.toMatchObject({ status: 422 }); // no questions yet
    const saved = await saveSurveyDraft(db, mgr, ev.id, surveyInput);
    expect(saved.hasUnpublishedChanges).toBe(true);
    await expect(submitSurvey(db, ev.slug, { answers: answersFor(surveyInput.questions, 5) }, DURING)).rejects.toMatchObject({ code: "survey_unavailable" });
    const pub = await publishSurvey(db, mgr, ev.id);
    expect(pub.survey).toMatchObject({ status: "published", version: 1 });
    expect(pub.hasUnpublishedChanges).toBe(false);
    await expect(submitSurvey(db, ev.slug, { answers: answersFor(surveyInput.questions, 5) }, T("2026-10-19T00:00:00Z"))).rejects.toMatchObject({ code: "survey_not_open" });
    await expect(submitSurvey(db, ev.slug, { answers: answersFor(surveyInput.questions, 9) }, DURING)).rejects.toMatchObject({ status: 422 });
    await expect(submitSurvey(db, ev.slug, { answers: answersFor(surveyInput.questions, 4) }, DURING)).resolves.toBeTruthy();
    await setSurveyOpen(db, mgr, ev.id, false);
    await expect(submitSurvey(db, ev.slug, { answers: answersFor(surveyInput.questions, 4) }, DURING)).rejects.toMatchObject({ code: "survey_unavailable" });
  });

  it("keeps old answers tied to the question version they were answered against", async () => {
    const mgr = await mkUser(db, "event_manager");
    const ev = await mkEvent(db, mgr);
    await saveSurveyDraft(db, mgr, ev.id, surveyInput);
    await publishSurvey(db, mgr, ev.id);
    await submitSurvey(db, ev.slug, { answers: answersFor(surveyInput.questions, 5), surveyVersion: 1 }, DURING);

    // v2: reword Q1, remove Q5, change Q2 options
    const [q1, q2, q3, q4] = surveyInput.questions;
    await saveSurveyDraft(db, mgr, ev.id, { ...surveyInput, questions: [{ ...q1, title: "ภาพรวม (ปรับคำ)" }, { ...q2, options: ["Social", "เพื่อน", "โปสเตอร์"] }, q3, q4] });
    const v2 = await publishSurvey(db, mgr, ev.id);
    expect(v2.survey.version).toBe(2);

    // A participant who loaded v1 before the republish can still submit against v1 (including the removed question).
    await submitSurvey(db, ev.slug, { answers: answersFor(surveyInput.questions, 3), surveyVersion: 1 }, DURING);
    // New participants get v2 and the new option.
    const pubNow = await getPublicSurvey(db, ev.slug, DURING);
    expect(pubNow?.surveyData?.version).toBe(2);
    await submitSurvey(db, ev.slug, { answers: { [q1.id]: 4, [q2.id]: "โปสเตอร์" }, surveyVersion: 2 }, DURING);
    // ...but "โปสเตอร์" is not valid for version 1
    await expect(submitSurvey(db, ev.slug, { answers: { [q1.id]: 4, [q2.id]: "โปสเตอร์" }, surveyVersion: 1 }, DURING)).rejects.toMatchObject({ status: 422 });

    const rep = await eventReport(db, mgr, ev.id, {}, DURING);
    expect(rep.kpis.responses).toBe(3);
    const rating = rep.questions.find((q) => q.id === q1.id)!;
    expect(rating.title).toBe("ภาพรวม (ปรับคำ)");
    expect(rating.summary).toMatchObject({ kind: "rating", total: 3, average: 4 });
    expect(rep.questions.find((q) => q.id === surveyInput.questions[4].id)?.summary).toMatchObject({ kind: "text", total: 2 }); // removed question's answers survive
  });

  it("links a response to a registration via token, once; foreign/unknown tokens become anonymous", async () => {
    const mgr = await mkUser(db, "event_manager");
    const ev = await mkEvent(db, mgr), other = await mkEvent(db, mgr, { name: "Other" });
    await saveSurveyDraft(db, mgr, ev.id, surveyInput); await publishSurvey(db, mgr, ev.id);
    const r = await submitRegistration(db, ev.slug, reg(), DURING);
    const rOther = await submitRegistration(db, other.slug, reg(), DURING);
    const a = answersFor(surveyInput.questions, 5);
    await submitSurvey(db, ev.slug, { answers: a, participantToken: r.participantToken }, DURING);
    await expect(submitSurvey(db, ev.slug, { answers: a, participantToken: r.participantToken }, DURING)).rejects.toMatchObject({ status: 409 });
    await submitSurvey(db, ev.slug, { answers: a, participantToken: rOther.participantToken }, DURING); // other event's token
    await submitSurvey(db, ev.slug, { answers: a, participantToken: randomUUID() }, DURING);
    const rows = await db.select().from(surveyResponses);
    expect(rows.filter((x) => x.registrationId)).toHaveLength(1);
    expect(rows).toHaveLength(3);
  });
});

describe("reports and exports", () => {
  it("aggregates per event and dashboard totals only for events the actor may see", async () => {
    const sa = await mkUser(db, "super_admin"), a = await mkUser(db, "event_manager"), b = await mkUser(db, "event_manager");
    const evA = await mkEvent(db, a), evB = await mkEvent(db, b, { name: "B" });
    await submitRegistration(db, evA.slug, reg(), DURING);
    await submitRegistration(db, evA.slug, reg({ email: "x@y.co", gender: "หญิง" }), DURING);
    await submitRegistration(db, evB.slug, reg(), DURING);
    const rep = await eventReport(db, a, evA.id, { fieldKey: "gender" }, DURING);
    expect(rep.kpis.registrations).toBe(2);
    expect(rep.breakdown.find((x) => x.label === "หญิง")?.count).toBe(1);
    expect(rep.trend.at(-1)).toEqual({ day: "2026-10-21", count: 2 });
    expect((await dashboardStats(db, a, DURING)).totals).toMatchObject({ events: 1, registrations: 2, live: 1 });
    expect((await dashboardStats(db, sa, DURING)).totals).toMatchObject({ events: 2, registrations: 3 });
  });

  it("exports CSV/XLSX with Bangkok timestamps, formula-injection protection and an audit trail", async () => {
    const mgr = await mkUser(db, "event_manager");
    const ev = await mkEvent(db, mgr);
    await submitRegistration(db, ev.slug, reg({ full_name: "=HYPERLINK(\"http://evil\",\"x\")" }), T("2026-10-21T17:30:00Z"));
    const t = await registrationsTable(db, mgr, ev.id);
    const csv = tableToCsv(t);
    expect(csv.startsWith("\ufeff")).toBe(true);
    expect(csv).toContain(`"'=HYPERLINK(""http://evil"",""x"")"`);
    expect(csv).toContain("2026-10-22 00:30:00"); // 17:30Z == 00:30 next day in Bangkok
    expect(t.header[1]).toContain("Asia/Bangkok");

    const xlsx = await tableToXlsx(t);
    const wb = new ExcelJS.Workbook(); await wb.xlsx.load(xlsx as unknown as ArrayBuffer);
    const cell = wb.worksheets[0].getRow(2).getCell(4).value as { richText?: { text: string }[] } | string;
    const text = typeof cell === "string" ? cell : cell.richText?.map((x) => x.text).join("");
    expect(text).toBe(`'=HYPERLINK("http://evil","x")`);
    const logs = await db.select().from(auditLogs).where(eq(auditLogs.action, "export.registrations"));
    expect(logs).toHaveLength(1);
  });

  it("survey export has one column per question and resolves old versions", async () => {
    const mgr = await mkUser(db, "event_manager");
    const ev = await mkEvent(db, mgr);
    await saveSurveyDraft(db, mgr, ev.id, surveyInput); await publishSurvey(db, mgr, ev.id);
    await submitSurvey(db, ev.slug, { answers: answersFor(surveyInput.questions, 5) }, DURING);
    const t = await surveyTable(db, mgr, ev.id);
    expect(t.header).toHaveLength(4 + surveyInput.questions.length);
    expect(t.rows[0].slice(4)).toEqual(["5", "Social", "A; B", "ใช่", "ดีมาก"].map((x, i) => (i === 0 ? "5" : x)));
  });
});

describe("QR codes", () => {
  it("builds distinct, real URLs for registration and survey from APP_URL, and renders SVG/PNG", async () => {
    const u = eventUrls("creative-expo");
    expect(u).toEqual({ register: "https://events.test/e/creative-expo/register", survey: "https://events.test/e/creative-expo/survey", kiosk: "https://events.test/e/creative-expo/kiosk" });
    expect(u.register).not.toBe(u.survey);
    expect(await qrSvg(u.register)).toMatch(/^<\?xml|^<svg/);
    expect((await qrPng(u.survey)).subarray(0, 4).toString("hex")).toBe("89504e47");
    expect(await qrSvg(u.register)).not.toBe(await qrSvg(u.survey));
  });
});
