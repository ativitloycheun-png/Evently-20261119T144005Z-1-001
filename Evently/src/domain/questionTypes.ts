import type { SurveyQuestionSnapshot } from "@/db/schema";

export type QuestionDef = SurveyQuestionSnapshot;
export type QType = QuestionDef["type"];
type Check = { ok: true; value: unknown } | { ok: false; error: string };

export type Summary =
  | { kind: "choice"; counts: { label: string; count: number }[]; total: number }
  | { kind: "rating"; average: number | null; distribution: { value: number; count: number }[]; total: number; scaleMax: number }
  | { kind: "text"; samples: string[]; total: number };

type TypeDef = {
  label: string;
  hasOptions: boolean;
  /** Normalise + validate one answer. `v` is already known to be present (non-empty). */
  parse(q: QuestionDef, v: unknown): Check;
  isEmpty(v: unknown): boolean;
  summarize(q: QuestionDef, answers: unknown[]): Summary;
  /** Human-readable text for CSV/XLSX exports. */
  toText(q: QuestionDef, a: unknown): string;
};

const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const textSummary = (_q: QuestionDef, a: unknown[]): Summary => ({ kind: "text", samples: a.map(String).slice(-20).reverse(), total: a.length });
const choiceSummary = (q: QuestionDef, a: unknown[]): Summary => {
  const counts = new Map(q.options.map((o) => [o, 0]));
  for (const x of a) for (const v of Array.isArray(x) ? x : [x]) counts.set(String(v), (counts.get(String(v)) ?? 0) + 1);
  return { kind: "choice", counts: [...counts].map(([label, count]) => ({ label, count })), total: a.length };
};

/** Add a new question type = add one entry here (+ a renderer in components/QuestionInput + DB enum value). */
export const QUESTION_TYPES: Record<QType, TypeDef> = {
  short_text: {
    label: "คำตอบสั้น", hasOptions: false, isEmpty: (v) => str(v) === "",
    parse: (_q, v) => (typeof v !== "string" ? { ok: false, error: "คำตอบไม่ถูกต้อง" } : str(v).length > 500 ? { ok: false, error: "ยาวเกิน 500 ตัวอักษร" } : { ok: true, value: str(v) }),
    summarize: textSummary, toText: (_q, a) => String(a),
  },
  long_text: {
    label: "คำตอบยาว", hasOptions: false, isEmpty: (v) => str(v) === "",
    parse: (_q, v) => (typeof v !== "string" ? { ok: false, error: "คำตอบไม่ถูกต้อง" } : str(v).length > 5000 ? { ok: false, error: "ยาวเกิน 5,000 ตัวอักษร" } : { ok: true, value: str(v) }),
    summarize: textSummary, toText: (_q, a) => String(a),
  },
  single_choice: {
    label: "ตัวเลือกเดียว", hasOptions: true, isEmpty: (v) => str(v) === "",
    parse: (q, v) => (typeof v === "string" && q.options.includes(v) ? { ok: true, value: v } : { ok: false, error: "กรุณาเลือกจากตัวเลือกที่กำหนด" }),
    summarize: choiceSummary, toText: (_q, a) => String(a),
  },
  multiple_choice: {
    label: "หลายตัวเลือก", hasOptions: true, isEmpty: (v) => !Array.isArray(v) || v.length === 0,
    parse: (q, v) => {
      if (!Array.isArray(v) || !v.every((x) => typeof x === "string" && q.options.includes(x))) return { ok: false, error: "กรุณาเลือกจากตัวเลือกที่กำหนด" };
      return { ok: true, value: [...new Set(v as string[])] };
    },
    summarize: choiceSummary, toText: (_q, a) => (Array.isArray(a) ? a.join("; ") : String(a)),
  },
  rating: {
    label: "คะแนน", hasOptions: false, isEmpty: (v) => v === undefined || v === null || v === "",
    parse: (q, v) => {
      const max = q.config.scaleMax ?? 5, n = Number(v);
      return Number.isInteger(n) && n >= 1 && n <= max ? { ok: true, value: n } : { ok: false, error: `กรุณาให้คะแนน 1–${max}` };
    },
    summarize: (q, a): Summary => {
      const max = q.config.scaleMax ?? 5;
      const nums = a.map(Number).filter((n) => Number.isFinite(n));
      return {
        kind: "rating", scaleMax: max, total: nums.length,
        average: nums.length ? Math.round((nums.reduce((s, n) => s + n, 0) / nums.length) * 100) / 100 : null,
        distribution: Array.from({ length: max }, (_, i) => ({ value: i + 1, count: nums.filter((n) => n === i + 1).length })),
      };
    },
    toText: (_q, a) => String(a),
  },
  yes_no: {
    label: "ใช่ / ไม่ใช่", hasOptions: false, isEmpty: (v) => typeof v !== "boolean",
    parse: (_q, v) => (typeof v === "boolean" ? { ok: true, value: v } : { ok: false, error: "กรุณาเลือกใช่หรือไม่ใช่" }),
    summarize: (_q, a): Summary => {
      const yes = a.filter((x) => x === true).length;
      return { kind: "choice", total: a.length, counts: [{ label: "ใช่", count: yes }, { label: "ไม่ใช่", count: a.length - yes }] };
    },
    toText: (_q, a) => (a === true ? "ใช่" : "ไม่ใช่"),
  },
};
export const QUESTION_TYPE_LIST = (Object.keys(QUESTION_TYPES) as QType[]).map((k) => ({ value: k, label: QUESTION_TYPES[k].label }));

export function validateAnswers(
  questions: QuestionDef[], input: unknown,
): { ok: true; answers: { questionId: string; answer: unknown }[] } | { ok: false; errors: Record<string, string> } {
  const raw = (input && typeof input === "object" && !Array.isArray(input) ? input : {}) as Record<string, unknown>;
  const answers: { questionId: string; answer: unknown }[] = [];
  const errors: Record<string, string> = {};
  for (const q of questions) {
    const def = QUESTION_TYPES[q.type];
    const v = raw[q.id];
    if (v === undefined || v === null || def.isEmpty(v)) {
      if (q.required) errors[q.id] = "กรุณาตอบคำถามนี้";
      continue;
    }
    const r = def.parse(q, v);
    if (r.ok) answers.push({ questionId: q.id, answer: r.value });
    else errors[q.id] = r.error;
  }
  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, answers };
}

/** Publish-time validation of the survey definition. Returns a list of problems (empty = OK). */
export function validateSurveyForPublish(s: { title: string; questions: QuestionDef[] }): string[] {
  const p: string[] = [];
  if (!s.title.trim()) p.push("ต้องตั้งชื่อแบบสอบถาม");
  if (s.questions.length === 0) p.push("ต้องมีอย่างน้อย 1 คำถาม");
  s.questions.forEach((q, i) => {
    const n = i + 1;
    if (!q.title.trim()) p.push(`คำถามที่ ${n}: ยังไม่มีข้อความคำถาม`);
    if (QUESTION_TYPES[q.type].hasOptions) {
      const o = q.options.map((x) => x.trim()).filter(Boolean);
      if (o.length < 2) p.push(`คำถามที่ ${n}: ต้องมีอย่างน้อย 2 ตัวเลือก`);
      if (new Set(o).size !== o.length) p.push(`คำถามที่ ${n}: มีตัวเลือกซ้ำ`);
    }
    if (q.type === "rating") {
      const m = q.config.scaleMax ?? 5;
      if (!Number.isInteger(m) || m < 3 || m > 10) p.push(`คำถามที่ ${n}: ช่วงคะแนนต้องอยู่ระหว่าง 3–10`);
    }
  });
  return p;
}
