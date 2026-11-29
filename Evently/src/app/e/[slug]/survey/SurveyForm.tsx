"use client";
import { useState } from "react";
import { api, ApiError } from "@/components/client-api";
import { QuestionInput } from "@/components/FormControls";
import { Alert } from "@/components/ui";
import { QUESTION_TYPES, validateAnswers, type QuestionDef } from "@/domain/questionTypes";

export function SurveyForm({ slug, version, questions, token }: { slug: string; version: number; questions: QuestionDef[]; token: string | null }) {
  const [vals, setVals] = useState<Record<string, unknown>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false), [error, setError] = useState(""), [done, setDone] = useState(false);
  const answered = questions.filter((q) => !QUESTION_TYPES[q.type].isEmpty(vals[q.id])).length;
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setError("");
    const v = validateAnswers(questions, vals);
    if (!v.ok) { setErrors(v.errors); setError("กรุณาตอบคำถามที่จำเป็นให้ครบ"); document.getElementById(Object.keys(v.errors)[0])?.scrollIntoView?.({ block: "center" }); return; }
    setBusy(true);
    try {
      const hp = (e.currentTarget as HTMLFormElement).elements.namedItem("website") as HTMLInputElement | null;
      await api(`/api/public/${slug}/survey`, { body: { answers: vals, surveyVersion: version, participantToken: token, website: hp?.value } });
      setDone(true);
    } catch (x) { if (x instanceof ApiError) { setError(x.message); setErrors(x.fields ?? {}); } else setError("เกิดข้อผิดพลาด"); } finally { setBusy(false); }
  }
  if (done) return <div className="notice" style={{ textAlign: "center", padding: "20px 0" }} role="status"><div className="success-mark" aria-hidden>✓</div><h2 style={{ margin: "0 0 6px" }}>ขอบคุณสำหรับความคิดเห็น</h2><p className="muted" style={{ fontSize: 13 }}>ส่งคำตอบเรียบร้อยแล้ว</p></div>;
  return (
    <form onSubmit={submit} noValidate>
      <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={questions.length} aria-valuenow={answered} aria-label="ความคืบหน้า" style={{ marginBottom: 20 }}><span style={{ width: `${questions.length ? (answered / questions.length) * 100 : 0}%` }} /></div>
      {error && <div className="mb-m"><Alert kind="error">{error}</Alert></div>}
      {questions.map((q, i) => <div id={q.id} key={q.id}><QuestionInput q={q} index={i} value={vals[q.id]} error={errors[q.id]} disabled={busy} onChange={(v) => { setVals((p) => ({ ...p, [q.id]: v })); setErrors((p) => { const { [q.id]: _, ...r } = p; return r; }); }} /></div>)}
      <div className="honeypot" aria-hidden><label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
      <button className="primary-btn" style={{ width: "100%", padding: 14, marginTop: 8 }} disabled={busy}>{busy && <span className="spinner" />}ส่งคำตอบ</button>
    </form>
  );
}
