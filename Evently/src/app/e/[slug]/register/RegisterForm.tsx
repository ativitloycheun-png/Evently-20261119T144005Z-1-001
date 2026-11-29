"use client";
import Link from "next/link";
import { useState } from "react";
import { api, ApiError } from "@/components/client-api";
import { DynamicFields } from "@/components/FormControls";
import { Alert } from "@/components/ui";
import { validateRegistration, type FieldDef } from "@/domain/registrationFields";

export function RegisterForm({ slug, fields, privacyText, surveyOpen }: { slug: string; fields: FieldDef[]; privacyText: string; surveyOpen: boolean }) {
  const [values, setValues] = useState<Record<string, unknown>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [consent, setConsent] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState("");
  const [done, setDone] = useState<{ token: string | null } | null>(null);
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setError("");
    const v = validateRegistration(fields, values); // fast client feedback; the server re-validates authoritatively
    const errs: Record<string, string> = v.ok ? {} : v.errors;
    if (!consent) errs.consent = "กรุณายินยอมก่อนลงทะเบียน";
    setErrors(errs);
    if (Object.keys(errs).length) { setError("กรุณาตรวจสอบข้อมูลที่กรอก"); return; }
    setBusy(true);
    try {
      const form = e.currentTarget as HTMLFormElement;
      const r = await api<{ participantToken: string | null }>(`/api/public/${slug}/register`, { body: { data: values, consent: true, website: (form.elements.namedItem("website") as HTMLInputElement | null)?.value } });
      setDone({ token: r.participantToken });
    } catch (x) {
      if (x instanceof ApiError) { setError(x.message); setErrors(x.fields ?? {}); } else setError("เกิดข้อผิดพลาด");
    } finally { setBusy(false); }
  }
  if (done) return (
    <div className="notice" style={{ textAlign: "center", padding: "20px 0" }} role="status">
      <div className="success-mark" aria-hidden>✓</div><h2 style={{ margin: "0 0 6px" }}>ลงทะเบียนสำเร็จ</h2>
      <p className="muted" style={{ fontSize: 13 }}>ขอบคุณที่ลงทะเบียน แล้วพบกันในงาน</p>
      {surveyOpen && <Link className="primary-btn" href={`/e/${slug}/survey${done.token ? `?r=${done.token}` : ""}`}>ตอบแบบสอบถาม</Link>}
    </div>
  );
  return (
    <form onSubmit={submit} noValidate>
      {error && <div className="mb-m"><Alert kind="error">{error}</Alert></div>}
      <DynamicFields fields={fields} values={values} errors={errors} disabled={busy} onChange={(k, v) => { setValues((p) => ({ ...p, [k]: v })); setErrors((p) => { const { [k]: _, ...rest } = p; return rest; }); }} />
      <div className="honeypot" aria-hidden><label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
      <label className="consent-line" style={{ display: "flex", gap: 8, fontSize: 11, color: "#59627a", lineHeight: 1.6 }}><input type="checkbox" checked={consent} disabled={busy} aria-invalid={!!errors.consent} onChange={(e) => setConsent(e.target.checked)} /><span>{privacyText}</span></label>
      {errors.consent && <span className="field-error" role="alert">{errors.consent}</span>}
      <button className="primary-btn" style={{ width: "100%", padding: 14, marginTop: 16 }} disabled={busy}>{busy && <span className="spinner" />}ลงทะเบียน</button>
    </form>
  );
}
