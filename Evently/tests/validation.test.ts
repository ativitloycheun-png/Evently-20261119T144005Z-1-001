import { describe, expect, it } from "vitest";
import { DEFAULT_FIELDS, validateFieldDefs, validateRegistration, type FieldDef } from "@/domain/registrationFields";
import { validateAnswers, validateSurveyForPublish, type QuestionDef } from "@/domain/questionTypes";
import { effectiveStatus, registrationWindow, surveyWindow } from "@/domain/eventStatus";
import { csvCell, toCsv } from "@/lib/security";
import { fromBangkokInput, toBangkokInput, exportTimestamp, dayKey } from "@/lib/time";
import { themeVars } from "@/lib/theme";
import { T } from "./helpers";

const fields: FieldDef[] = DEFAULT_FIELDS.map((f, i) => ({ ...f, sortOrder: i }));

describe("dynamic registration validation", () => {
  it("accepts valid data and drops unknown keys", () => {
    const r = validateRegistration(fields, { full_name: " Somchai ", email: "a@b.co", age: "30", faculty: "บริหารธุรกิจ", gender: "ชาย", evil: "x" });
    expect(r).toEqual({ ok: true, value: { full_name: "Somchai", email: "a@b.co", age: 30, faculty: "บริหารธุรกิจ", gender: "ชาย" } });
  });
  it("enforces required, formats, ranges and option membership", () => {
    const r = validateRegistration(fields, { full_name: "", email: "nope", age: 200, faculty: "ไม่มีคณะนี้" });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.errors).sort()).toEqual(["age", "email", "faculty", "full_name"]);
  });
  it("ignores disabled fields entirely (neither required nor stored)", () => {
    const f = fields.map((x) => (x.key === "email" ? { ...x, enabled: false } : x));
    const r = validateRegistration(f, { full_name: "A", email: "junk" });
    expect(r).toEqual({ ok: true, value: { full_name: "A" } });
  });
  it("rejects object/array payloads for scalar fields", () => {
    const r = validateRegistration(fields, { full_name: { $ne: 1 }, email: "a@b.co" });
    expect(r.ok).toBe(false);
  });
  it("validates field definitions (duplicate keys, <2 options, bad key)", () => {
    const base = fields[0];
    expect(validateFieldDefs([base, base])).toMatch(/ซ้ำ/);
    expect(validateFieldDefs([{ ...base, key: "Bad Key" }])).toMatch(/ไม่ถูกต้อง/);
    expect(validateFieldDefs([{ ...base, key: "x", type: "select", options: ["only"] }])).toMatch(/2 ตัวเลือก/);
    expect(validateFieldDefs(fields)).toBeNull();
  });
});

const q = (over: Partial<QuestionDef>): QuestionDef => ({ id: "q1", type: "short_text", title: "t", description: "", required: true, options: [], config: {}, ...over });

describe("survey answer validation (all question types)", () => {
  it("rating 1..N, single/multiple choice membership, yes/no, text limits", () => {
    const qs = [
      q({ id: "r", type: "rating", config: { scaleMax: 5 } }),
      q({ id: "s", type: "single_choice", options: ["A", "B"] }),
      q({ id: "m", type: "multiple_choice", options: ["A", "B", "C"], required: false }),
      q({ id: "y", type: "yes_no" }),
      q({ id: "t", type: "long_text", required: false }),
    ];
    expect(validateAnswers(qs, { r: 5, s: "A", m: ["A", "C", "A"], y: false, t: " hi " })).toEqual({
      ok: true, answers: [{ questionId: "r", answer: 5 }, { questionId: "s", answer: "A" }, { questionId: "m", answer: ["A", "C"] }, { questionId: "y", answer: false }, { questionId: "t", answer: "hi" }],
    });
    const bad = validateAnswers(qs, { r: 6, s: "Z", m: ["Q"], y: "yes" });
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(Object.keys(bad.errors).sort()).toEqual(["m", "r", "s", "y"]);
  });
  it("required vs optional; yes_no false counts as answered", () => {
    expect(validateAnswers([q({ id: "y", type: "yes_no" })], {}).ok).toBe(false);
    expect(validateAnswers([q({ id: "y", type: "yes_no" })], { y: false }).ok).toBe(true);
    expect(validateAnswers([q({ required: false })], {})).toEqual({ ok: true, answers: [] });
  });
  it("publish validation catches empty surveys, empty titles, <2 options, bad scale", () => {
    expect(validateSurveyForPublish({ title: "x", questions: [] })).toHaveLength(1);
    const p = validateSurveyForPublish({ title: "x", questions: [q({ title: " " }), q({ id: "b", type: "single_choice", options: ["only"] }), q({ id: "c", type: "rating", config: { scaleMax: 99 } })] });
    expect(p).toHaveLength(3);
  });
});

describe("event time windows", () => {
  const ev = { status: "published" as const, startsAt: T("2026-10-20T02:00:00Z"), endsAt: T("2026-10-22T10:00:00Z"), registrationOpensAt: null, registrationClosesAt: null, surveyOpensAt: null, surveyClosesAt: null };
  it("derives scheduled/live/ended from dates; draft & archived are stored", () => {
    expect(effectiveStatus(ev, T("2026-10-01T00:00:00Z"))).toBe("scheduled");
    expect(effectiveStatus(ev, T("2026-10-21T00:00:00Z"))).toBe("live");
    expect(effectiveStatus(ev, T("2026-11-01T00:00:00Z"))).toBe("ended");
    expect(effectiveStatus({ ...ev, status: "draft" }, T("2026-10-21T00:00:00Z"))).toBe("draft");
    expect(effectiveStatus({ ...ev, status: "archived" }, T("2026-10-21T00:00:00Z"))).toBe("archived");
  });
  it("registration defaults: open once published, closes at event end; explicit window overrides", () => {
    expect(registrationWindow(ev, T("2026-10-01T00:00:00Z"))).toBe("open");
    expect(registrationWindow(ev, T("2026-10-22T10:00:01Z"))).toBe("closed");
    expect(registrationWindow({ ...ev, status: "draft" }, T("2026-10-21T00:00:00Z"))).toBe("unavailable");
    const w = { ...ev, registrationOpensAt: T("2026-10-10T00:00:00Z"), registrationClosesAt: T("2026-10-15T00:00:00Z") };
    expect(registrationWindow(w, T("2026-10-09T00:00:00Z"))).toBe("not_open");
    expect(registrationWindow(w, T("2026-10-12T00:00:00Z"))).toBe("open");
    expect(registrationWindow(w, T("2026-10-16T00:00:00Z"))).toBe("closed");
  });
  it("survey defaults: opens at event start, no close", () => {
    expect(surveyWindow(ev, T("2026-10-19T00:00:00Z"))).toBe("not_open");
    expect(surveyWindow(ev, T("2027-01-01T00:00:00Z"))).toBe("open");
  });
});

describe("timezone (Asia/Bangkok) and CSV safety", () => {
  it("round-trips datetime-local values as Bangkok wall time", () => {
    const d = fromBangkokInput("2026-10-20T09:00");
    expect(d.toISOString()).toBe("2026-10-20T02:00:00.000Z");
    expect(toBangkokInput(d)).toBe("2026-10-20T09:00");
    expect(exportTimestamp(T("2026-10-20T17:30:05Z"))).toBe("2026-10-21 00:30:05"); // crosses midnight in Bangkok
    expect(dayKey(T("2026-10-20T17:30:05Z"))).toBe("2026-10-21");
  });
  it("neutralises CSV formula injection and escapes quotes", () => {
    for (const bad of ["=1+1", "+cmd|' /C calc'!A0", "-2+3", "@SUM(A1)", "\t=1", "\r=1"]) expect(csvCell(bad)).toBe(`"'${bad}"`);
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell(-5)).toBe('"-5"'); // real numbers are not touched
    expect(toCsv([["a", "=x"]])).toBe('\ufeff"a","\'=x"\r\n');
  });
  it("derives theme tokens from a brand colour", () => {
    expect(themeVars("#3f7fd6")["--primary"]).toBe("#3f7fd6");
    expect(themeVars("not-a-colour")["--primary"]).toBe("#6558e8");
  });
});
