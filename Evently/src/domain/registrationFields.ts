import type { RegistrationFieldRow } from "@/db/schema";

export type FieldDef = Pick<RegistrationFieldRow, "key" | "label" | "type" | "options" | "config" | "required" | "enabled" | "sortOrder">;
export const FIELD_TYPE_LABEL: Record<FieldDef["type"], string> = {
  text: "ข้อความสั้น", email: "อีเมล", tel: "เบอร์โทร", number: "ตัวเลข", textarea: "ข้อความยาว", select: "Dropdown", radio: "ตัวเลือกเดียว (Radio)",
};
export const CHOICE_FIELD_TYPES = ["select", "radio"] as const;

/** Defaults offered to a new event (matches the prototype's form). Admin can disable/reorder/edit them. */
export const DEFAULT_FIELDS: Omit<FieldDef, "sortOrder">[] = [
  { key: "full_name", label: "ชื่อ–นามสกุล", type: "text", options: [], config: { placeholder: "ชื่อ และนามสกุล" }, required: true, enabled: true },
  { key: "email", label: "อีเมล", type: "email", options: [], config: { placeholder: "you@example.com" }, required: true, enabled: true },
  { key: "age", label: "อายุ", type: "number", options: [], config: { min: 1, max: 120, placeholder: "อายุ (ปี)" }, required: false, enabled: true },
  { key: "faculty", label: "คณะ / หน่วยงาน", type: "select", options: ["เทคโนโลยีสารสนเทศ", "บริหารธุรกิจ", "การสร้างเจ้าของธุรกิจ", "อื่น ๆ"], config: {}, required: false, enabled: true },
  { key: "gender", label: "เพศ", type: "radio", options: ["หญิง", "ชาย", "ไม่ประสงค์ระบุ"], config: {}, required: false, enabled: true },
];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const TEL_RE = /^[0-9+()\-\s]{6,20}$/;
export const normalizeEmail = (s: string) => s.trim().toLowerCase();

export type ValidationResult<T> = { ok: true; value: T } | { ok: false; errors: Record<string, string> };

/**
 * Validates a submission against the event's *current* field schema. Used on both client and server;
 * the server result is authoritative. Unknown keys and disabled fields are dropped, never stored.
 */
export function validateRegistration(fields: FieldDef[], input: unknown): ValidationResult<Record<string, unknown>> {
  const raw = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  const errors: Record<string, string> = {};
  for (const f of fields.filter((x) => x.enabled)) {
    const v = raw[f.key];
    const empty = v === undefined || v === null || (typeof v === "string" && v.trim() === "");
    if (empty) {
      if (f.required) errors[f.key] = `กรุณากรอก${f.label}`;
      continue;
    }
    if (typeof v !== "string" && typeof v !== "number") { errors[f.key] = `${f.label}ไม่ถูกต้อง`; continue; }
    const s = String(v).trim();
    switch (f.type) {
      case "text": if (s.length > 200) errors[f.key] = `${f.label}ต้องไม่เกิน 200 ตัวอักษร`; else out[f.key] = s; break;
      case "textarea": if (s.length > 2000) errors[f.key] = `${f.label}ต้องไม่เกิน 2,000 ตัวอักษร`; else out[f.key] = s; break;
      case "email": if (!EMAIL_RE.test(s) || s.length > 254) errors[f.key] = "รูปแบบอีเมลไม่ถูกต้อง"; else out[f.key] = s; break;
      case "tel": if (!TEL_RE.test(s)) errors[f.key] = "รูปแบบเบอร์โทรไม่ถูกต้อง"; else out[f.key] = s; break;
      case "number": {
        const n = Number(s);
        const { min, max } = f.config;
        if (!Number.isFinite(n)) errors[f.key] = `${f.label}ต้องเป็นตัวเลข`;
        else if (min !== undefined && n < min) errors[f.key] = `${f.label}ต้องไม่น้อยกว่า ${min}`;
        else if (max !== undefined && n > max) errors[f.key] = `${f.label}ต้องไม่เกิน ${max}`;
        else out[f.key] = n;
        break;
      }
      case "select":
      case "radio": if (!f.options.includes(s)) errors[f.key] = `กรุณาเลือก${f.label}จากตัวเลือกที่กำหนด`; else out[f.key] = s; break;
    }
  }
  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, value: out };
}

/** Validates the admin-side field definitions themselves. */
export function validateFieldDefs(fields: FieldDef[]): string | null {
  const keys = new Set<string>();
  for (const f of fields) {
    if (!/^[a-z][a-z0-9_]{0,39}$/.test(f.key)) return `คีย์ของฟิลด์ "${f.label}" ไม่ถูกต้อง (ใช้ a-z, 0-9, _)`;
    if (keys.has(f.key)) return `คีย์ฟิลด์ซ้ำ: ${f.key}`;
    keys.add(f.key);
    if (!f.label.trim()) return "ทุกฟิลด์ต้องมีชื่อที่แสดง";
    if ((f.type === "select" || f.type === "radio")) {
      const o = f.options.map((x) => x.trim()).filter(Boolean);
      if (o.length < 2) return `ฟิลด์ "${f.label}" ต้องมีอย่างน้อย 2 ตัวเลือก`;
      if (new Set(o).size !== o.length) return `ฟิลด์ "${f.label}" มีตัวเลือกซ้ำ`;
    }
  }
  return null;
}
