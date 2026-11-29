"use client";
import { useId } from "react";
import { QUESTION_TYPES, type QuestionDef } from "@/domain/questionTypes";
import type { FieldDef } from "@/domain/registrationFields";

export function Toggle({ on, onChange, label, disabled }: { on: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return <button type="button" role="switch" aria-checked={on} aria-label={label} disabled={disabled} className={`toggle${on ? " on" : ""}`} onClick={() => onChange(!on)} />;
}

type Values = Record<string, unknown>;

/** Renders the registration form from the event's field schema (shared by the public form and the admin preview). */
export function DynamicFields({ fields, values, errors, onChange, disabled }: { fields: FieldDef[]; values: Values; errors?: Record<string, string>; onChange: (key: string, v: unknown) => void; disabled?: boolean }) {
  const uid = useId();
  return (
    <>
      {fields.filter((f) => f.enabled).map((f) => {
        const id = `${uid}-${f.key}`, err = errors?.[f.key], v = values[f.key] ?? "";
        const common = { id, disabled, "aria-invalid": err ? true : undefined, "aria-describedby": err ? `${id}-err` : undefined } as const;
        return (
          <div className="form-row" key={f.key}>
            {f.type === "radio" ? <div id={`${id}-l`} style={{ fontSize: 11, fontWeight: 800, marginBottom: 8 }}>{f.label}{f.required && <span className="required"> *</span>}</div>
              : <label htmlFor={id}>{f.label}{f.required && <span className="required"> *</span>}</label>}
            {f.type === "textarea" ? <textarea {...common} className="field" rows={3} maxLength={2000} value={String(v)} placeholder={f.config.placeholder} onChange={(e) => onChange(f.key, e.target.value)} />
              : f.type === "select" ? (
                <select {...common} className="field" value={String(v)} onChange={(e) => onChange(f.key, e.target.value)}>
                  <option value="">เลือก{f.label}</option>{f.options.map((o) => <option key={o} value={o}>{o}</option>)}
                </select>
              ) : f.type === "radio" ? (
                <div className="radio-line" role="radiogroup" aria-labelledby={`${id}-l`}>
                  {f.options.map((o) => (
                    <label key={o} className={`radio-choice${v === o ? " checked" : ""}`}>
                      <input type="radio" name={id} value={o} checked={v === o} disabled={disabled} onChange={() => onChange(f.key, o)} /> {o}
                    </label>
                  ))}
                </div>
              ) : (
                <input {...common} className="field" type={f.type === "number" ? "number" : f.type === "email" ? "email" : f.type === "tel" ? "tel" : "text"} inputMode={f.type === "number" ? "numeric" : undefined}
                  min={f.config.min} max={f.config.max} maxLength={f.type === "text" ? 200 : undefined} autoComplete={f.type === "email" ? "email" : f.type === "tel" ? "tel" : undefined}
                  placeholder={f.config.placeholder} value={String(v)} onChange={(e) => onChange(f.key, e.target.value)} />
              )}
            {err && <span id={`${id}-err`} className="field-error" role="alert">{err}</span>}
          </div>
        );
      })}
    </>
  );
}

/** One survey question, by type. Adding a question type = add a case here + an entry in QUESTION_TYPES. */
export function QuestionInput({ q, index, value, error, onChange, disabled }: { q: QuestionDef; index: number; value: unknown; error?: string; onChange: (v: unknown) => void; disabled?: boolean }) {
  const id = useId();
  const max = q.config.scaleMax ?? 5;
  const label = (
    <div id={`${id}-l`} style={{ fontSize: 11, fontWeight: 800, marginBottom: 8 }}>
      {index + 1}. {q.title || <span className="muted">(ยังไม่มีข้อความคำถาม)</span>}{q.required && <span className="required"> *</span>}
      {q.description && <span className="hint" style={{ fontWeight: 400 }}>{q.description}</span>}
    </div>
  );
  let input: React.ReactNode = null;
  switch (q.type) {
    case "rating":
      input = (
        <>
          <div className="rating-row" role="radiogroup" aria-labelledby={`${id}-l`} style={{ flexWrap: "wrap" }}>
            {Array.from({ length: max }, (_, i) => i + 1).map((n) => (
              <button key={n} type="button" role="radio" aria-checked={value === n} disabled={disabled} className={`rating-option${value === n ? " selected" : ""}`} onClick={() => onChange(n)}>{n}</button>
            ))}
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", color: "#9aa2b4", fontSize: 10, marginTop: 7 }}><span>ควรปรับปรุง</span><span>ดีเยี่ยม</span></div>
        </>
      );
      break;
    case "single_choice":
      input = (
        <div className="radio-line stack" role="radiogroup" aria-labelledby={`${id}-l`}>
          {q.options.map((o) => <label key={o} className={`radio-choice${value === o ? " checked" : ""}`}><input type="radio" name={id} checked={value === o} disabled={disabled} onChange={() => onChange(o)} /> {o}</label>)}
        </div>
      );
      break;
    case "multiple_choice": {
      const sel = Array.isArray(value) ? (value as string[]) : [];
      input = (
        <div className="radio-line stack" role="group" aria-labelledby={`${id}-l`}>
          {q.options.map((o) => (
            <label key={o} className={`radio-choice${sel.includes(o) ? " checked" : ""}`}>
              <input type="checkbox" checked={sel.includes(o)} disabled={disabled} onChange={(e) => onChange(e.target.checked ? [...sel, o] : sel.filter((x) => x !== o))} /> {o}
            </label>
          ))}
        </div>
      );
      break;
    }
    case "yes_no":
      input = (
        <div className="radio-line" role="radiogroup" aria-labelledby={`${id}-l`}>
          {([[true, "ใช่"], [false, "ไม่ใช่"]] as const).map(([v, t]) => <label key={t} className={`radio-choice${value === v ? " checked" : ""}`}><input type="radio" name={id} checked={value === v} disabled={disabled} onChange={() => onChange(v)} /> {t}</label>)}
        </div>
      );
      break;
    case "long_text":
      input = <textarea className="field" rows={3} maxLength={5000} disabled={disabled} aria-labelledby={`${id}-l`} value={String(value ?? "")} placeholder="เล่าให้เราฟังได้เลย..." onChange={(e) => onChange(e.target.value)} />;
      break;
    default:
      input = <input className="field" maxLength={500} disabled={disabled} aria-labelledby={`${id}-l`} value={String(value ?? "")} onChange={(e) => onChange(e.target.value)} />;
  }
  return (
    <div className="form-row" data-type={QUESTION_TYPES[q.type].label}>
      {label}{input}
      {error && <span className="field-error" role="alert">{error}</span>}
    </div>
  );
}
