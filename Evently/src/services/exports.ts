import { asc, eq } from "drizzle-orm";
import ExcelJS from "exceljs";
import type { DB } from "@/db";
import { registrationFields, registrations, surveyAnswers, surveyResponses, surveys } from "@/db/schema";
import { QUESTION_TYPES } from "@/domain/questionTypes";
import { neutralizeFormula, toCsv } from "@/lib/security";
import { exportTimestamp, TZ } from "@/lib/time";
import { audit } from "./audit";
import { assertEventAccess, type Actor } from "./permissions";
import { questionIndex } from "./surveys";

export type Table = { name: string; header: string[]; rows: unknown[][] };
const TS_HEADER = `เวลา (${TZ})`;

export async function registrationsTable(db: DB, actor: Actor, eventId: string): Promise<Table> {
  const ev = await assertEventAccess(db, actor, eventId, "report");
  const fields = await db.select().from(registrationFields).where(eq(registrationFields.eventId, eventId)).orderBy(asc(registrationFields.sortOrder));
  const regs = await db.select().from(registrations).where(eq(registrations.eventId, eventId)).orderBy(asc(registrations.submittedAt));
  const answered = new Set((await db.select({ r: surveyResponses.registrationId }).from(surveyResponses).innerJoin(surveys, eq(surveys.id, surveyResponses.surveyId)).where(eq(surveys.eventId, eventId))).map((x) => x.r));
  // Keep data from fields that were later removed/renamed instead of silently dropping it.
  const known = new Set(fields.map((f) => f.key));
  const legacy = [...new Set(regs.flatMap((r) => Object.keys(r.data)))].filter((k) => !known.has(k));
  const cols = [...fields.map((f) => ({ key: f.key, label: f.label })), ...legacy.map((k) => ({ key: k, label: `${k} (ฟิลด์เดิม)` }))];
  await audit(db, actor, "export.registrations", eventId, { rows: regs.length });
  return {
    name: "Registrations",
    header: ["รหัสการลงทะเบียน", `เวลาลงทะเบียน (${TZ})`, "เวอร์ชันข้อความยินยอม", ...cols.map((c) => c.label), "ตอบแบบสอบถามแล้ว"],
    rows: regs.map((r) => [r.id, exportTimestamp(r.submittedAt), r.consentVersion, ...cols.map((c) => r.data[c.key] ?? ""), answered.has(r.id) ? "ใช่" : "ไม่"]),
  };
}

export async function surveyTable(db: DB, actor: Actor, eventId: string): Promise<Table> {
  await assertEventAccess(db, actor, eventId, "report");
  const [sv] = await db.select().from(surveys).where(eq(surveys.eventId, eventId)).limit(1);
  if (!sv) return { name: "Survey", header: ["ยังไม่มีแบบสอบถาม"], rows: [] };
  const idx = await questionIndex(db, sv.id);
  const versionOf = new Map(idx.versions.map((v) => [v.id, v.version]));
  const resps = await db.select().from(surveyResponses).where(eq(surveyResponses.surveyId, sv.id)).orderBy(asc(surveyResponses.submittedAt));
  const answers = await db.select().from(surveyAnswers).innerJoin(surveyResponses, eq(surveyResponses.id, surveyAnswers.responseId)).where(eq(surveyResponses.surveyId, sv.id));
  const byResp = new Map<string, Map<string, unknown>>();
  for (const { survey_answers: a } of answers) (byResp.get(a.responseId) ?? byResp.set(a.responseId, new Map()).get(a.responseId)!).set(a.questionId, a.answer);
  await audit(db, actor, "export.survey", eventId, { rows: resps.length });
  return {
    name: "Survey",
    header: ["รหัสคำตอบ", `เวลาส่ง (${TZ})`, "เวอร์ชันแบบสอบถาม", "รหัสผู้ลงทะเบียน", ...idx.order.map((id) => idx.byId.get(id)!.title)],
    rows: resps.map((r) => [
      r.id, exportTimestamp(r.submittedAt), versionOf.get(r.surveyVersionId) ?? "", r.registrationId ?? "",
      ...idx.order.map((id) => { const a = byResp.get(r.id)?.get(id); return a === undefined ? "" : QUESTION_TYPES[idx.byId.get(id)!.type].toText(idx.byId.get(id)!, a); }),
    ]),
  };
}

export const tableToCsv = (t: Table) => toCsv([t.header, ...t.rows]);

export async function tableToXlsx(t: Table): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet(t.name.slice(0, 31));
  // Header is trusted app text, but cells are user-controlled → neutralise anything a spreadsheet could evaluate as a formula.
  ws.addRow(t.header).font = { bold: true };
  for (const r of t.rows) ws.addRow(r.map((v) => { const c = neutralizeFormula(v); return typeof c === "string" ? { richText: [{ text: c }] } : c; }));
  ws.columns.forEach((c) => { c.width = 22; });
  ws.views = [{ state: "frozen", ySplit: 1 }];
  return Buffer.from(await wb.xlsx.writeBuffer());
}
