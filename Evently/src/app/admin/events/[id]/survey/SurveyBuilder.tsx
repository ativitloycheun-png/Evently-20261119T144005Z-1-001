"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, ApiError } from "@/components/client-api";
import { QuestionInput, Toggle } from "@/components/FormControls";
import { useToast } from "@/components/Toast";
import { Alert } from "@/components/ui";
import { QUESTION_TYPE_LIST, QUESTION_TYPES, validateSurveyForPublish, type QuestionDef, type QType } from "@/domain/questionTypes";
import { themeVars } from "@/lib/theme";

type Data = { title: string; description: string; questions: QuestionDef[] };
type Meta = { status: "draft" | "published" | "closed"; version: number; responses: number; unpublished: boolean };

export function SurveyBuilder({ eventId, initial, meta, theme, eventPublished }: { eventId: string; initial: Data; meta: Meta; theme: string; eventPublished: boolean }) {
  const router = useRouter(), toast = useToast();
  const [d, setD] = useState<Data>(initial);
  const [dirty, setDirty] = useState(false), [busy, setBusy] = useState(""), [errors, setErrors] = useState<string[]>([]);
  const [pv, setPv] = useState<Record<string, unknown>>({});
  const edit = (p: Partial<Data>) => { setD((x) => ({ ...x, ...p })); setDirty(true); };
  const upQ = (i: number, p: Partial<QuestionDef>) => edit({ questions: d.questions.map((q, j) => (j === i ? { ...q, ...p } : q)) });
  const move = (i: number, dir: -1 | 1) => { const a = [...d.questions], j = i + dir; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; edit({ questions: a }); };
  const addQ = (type: QType) => edit({ questions: [...d.questions, { id: crypto.randomUUID(), type, title: "", description: "", required: true, options: QUESTION_TYPES[type].hasOptions ? ["ตัวเลือก 1", "ตัวเลือก 2"] : [], config: type === "rating" ? { scaleMax: 5 } : {} }] });
  const problems = validateSurveyForPublish(d);

  async function call(label: string, fn: () => Promise<unknown>, ok: string) {
    setBusy(label); setErrors([]);
    try { await fn(); toast(ok); router.refresh(); } catch (e) { setErrors(e instanceof ApiError ? [e.message, ...Object.values(e.fields ?? {}).filter((x) => x !== e.message)] : ["เกิดข้อผิดพลาด"]); return false; } finally { setBusy(""); }
    return true;
  }
  const save = () => call("save", () => api(`/api/events/${eventId}/survey`, { method: "PUT", body: d }), "บันทึกฉบับร่างแล้ว").then((ok) => ok && setDirty(false));
  async function publish() {
    if (problems.length) { setErrors(problems); return; }
    if (dirty && !(await save())) return;
    await call("publish", () => api(`/api/events/${eventId}/survey`, { body: { action: "publish" } }), `เผยแพร่เวอร์ชัน ${meta.version + 1} แล้ว`);
  }
  const toggleOpen = (open: boolean) => call("open", () => api(`/api/events/${eventId}/survey`, { body: { action: open ? "reopen" : "close" } }), open ? "เปิดรับคำตอบอีกครั้งแล้ว" : "ปิดรับคำตอบแล้ว");

  return (
    <div className="survey-layout" style={{ display: "grid", gridTemplateColumns: "minmax(0,1.3fr) minmax(0,1fr)", gap: 20, alignItems: "start" }}>
      <div>
        <div className="card">
          <div className="row">
            <span className={`status ${meta.status === "published" ? "live" : "ended"}`}>{meta.status === "published" ? "เปิดรับคำตอบ" : meta.status === "closed" ? "ปิดรับคำตอบ" : "ฉบับร่าง"}</span>
            {meta.version > 0 && <span className="chip">เผยแพร่แล้ว v{meta.version}</span>}
            <span className="chip">{meta.responses.toLocaleString()} คำตอบ</span>
            {(dirty || meta.unpublished) && meta.version > 0 && <span className="chip" style={{ color: "#8a5d12", background: "#fff8e9" }}>มีการแก้ไขที่ยังไม่เผยแพร่</span>}
          </div>
          {!eventPublished && <div className="mt-s"><Alert kind="warn">Event ยังไม่ได้เผยแพร่ — แม้เผยแพร่แบบสอบถามแล้ว ผู้เข้าร่วมก็ยังเปิดไม่ได้จนกว่าจะเผยแพร่ Event</Alert></div>}
          {meta.version > 0 && meta.responses > 0 && <div className="mt-s"><Alert kind="info">แก้ไขแล้วเผยแพร่ใหม่ได้ — คำตอบที่เก็บไว้แล้วจะยังผูกกับคำถามเวอร์ชันเดิม ไม่ถูกเปลี่ยน</Alert></div>}
        </div>
        {errors.length > 0 && <div className="mt-m"><Alert kind="error">{errors.length === 1 ? errors[0] : <><b>แก้ไขสิ่งต่อไปนี้ก่อน</b><ul>{errors.map((e, i) => <li key={i}>{e}</li>)}</ul></>}</Alert></div>}
        <div className="card mt-m">
          <div className="form-row"><label htmlFor="s-t">ชื่อแบบสอบถาม *</label><input id="s-t" className="field" value={d.title} onChange={(e) => edit({ title: e.target.value })} /></div>
          <div className="form-row"><label htmlFor="s-d">คำอธิบาย</label><textarea id="s-d" className="field" rows={2} value={d.description} onChange={(e) => edit({ description: e.target.value })} /></div>
        </div>
        {d.questions.map((q, i) => (
          <div className="builder-item mt-m" key={q.id}>
            <div className="item-head">
              <div className="icon-actions"><button type="button" className="action-icon" disabled={i === 0} onClick={() => move(i, -1)} aria-label="เลื่อนขึ้น">↑</button><button type="button" className="action-icon" disabled={i === d.questions.length - 1} onClick={() => move(i, 1)} aria-label="เลื่อนลง">↓</button></div>
              <strong className="grow" style={{ fontSize: 12 }}>คำถามที่ {i + 1}</strong>
              <div className="switch-row"><Toggle on={q.required} label={`บังคับตอบคำถามที่ ${i + 1}`} onChange={(v) => upQ(i, { required: v })} />บังคับ</div>
              <button type="button" className="action-icon" aria-label={`ลบคำถามที่ ${i + 1}`} onClick={() => edit({ questions: d.questions.filter((_, j) => j !== i) })}>🗑</button>
            </div>
            <div className="grid-2">
              <div className="form-row"><label htmlFor={`qt-${i}`}>ข้อความคำถาม</label><input id={`qt-${i}`} className="field" value={q.title} onChange={(e) => upQ(i, { title: e.target.value })} /></div>
              <div className="form-row"><label htmlFor={`qy-${i}`}>ชนิดคำถาม</label>
                <select id={`qy-${i}`} className="field" value={q.type} onChange={(e) => { const t = e.target.value as QType; upQ(i, { type: t, options: QUESTION_TYPES[t].hasOptions ? (q.options.length ? q.options : ["ตัวเลือก 1", "ตัวเลือก 2"]) : [], config: t === "rating" ? { scaleMax: q.config.scaleMax ?? 5 } : {} }); }}>
                  {QUESTION_TYPE_LIST.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}</select></div>
            </div>
            <div className="form-row"><label htmlFor={`qd-${i}`}>คำอธิบายเพิ่มเติม (ไม่บังคับ)</label><input id={`qd-${i}`} className="field" value={q.description} onChange={(e) => upQ(i, { description: e.target.value })} /></div>
            {QUESTION_TYPES[q.type].hasOptions && <div className="form-row"><label htmlFor={`qo-${i}`}>ตัวเลือก (บรรทัดละ 1 ตัวเลือก)</label><textarea id={`qo-${i}`} className="field" rows={4} value={q.options.join("\n")} onChange={(e) => upQ(i, { options: e.target.value.split("\n") })} /></div>}
            {q.type === "rating" && <div className="form-row"><label htmlFor={`qs-${i}`}>คะแนนสูงสุด</label><select id={`qs-${i}`} className="field" style={{ maxWidth: 140 }} value={q.config.scaleMax ?? 5} onChange={(e) => upQ(i, { config: { scaleMax: Number(e.target.value) } })}>{[3, 4, 5, 7, 10].map((n) => <option key={n} value={n}>1–{n}</option>)}</select></div>}
          </div>
        ))}
        {d.questions.length === 0 && <div className="empty-note mt-m">ยังไม่มีคำถาม — เพิ่มคำถามแรกจากปุ่มด้านล่าง</div>}
        <div className="card mt-m"><div className="card-head"><div><h3>เพิ่มคำถาม</h3></div></div><div className="row">{QUESTION_TYPE_LIST.map((t) => <button key={t.value} type="button" className="secondary-btn" onClick={() => addQ(t.value)}>＋ {t.label}</button>)}</div></div>
      </div>
      <div className="card preview-card" style={{ ...themeVars(theme), position: "sticky", top: 90 } as React.CSSProperties}>
        <div className="card-head"><div><h3>ตัวอย่างแบบสอบถาม</h3><p>ลองกรอกได้ ไม่มีการบันทึกคำตอบ</p></div></div>
        <h3 style={{ margin: "0 0 4px" }}>{d.title || "(ยังไม่มีชื่อ)"}</h3>{d.description && <p className="muted" style={{ fontSize: 12, marginTop: 0 }}>{d.description}</p>}
        {d.questions.map((q, i) => <QuestionInput key={q.id} q={q} index={i} value={pv[q.id]} onChange={(v) => setPv((p) => ({ ...p, [q.id]: v }))} />)}
        <button className="primary-btn" style={{ width: "100%" }} disabled>ส่งคำตอบ</button>
      </div>
      <div className="sticky-save" style={{ gridColumn: "1 / -1" }}>
        {dirty && <span className="muted" style={{ fontSize: 11 }}>มีการแก้ไขที่ยังไม่บันทึก</span>}
        {meta.version > 0 && <button className="secondary-btn" disabled={!!busy} onClick={() => toggleOpen(meta.status !== "published")}>{meta.status === "published" ? "ปิดรับคำตอบ" : "เปิดรับคำตอบอีกครั้ง"}</button>}
        <button className="secondary-btn" disabled={!!busy || !dirty} onClick={save}>{busy === "save" && <span className="spinner" />}บันทึกฉบับร่าง</button>
        <button className="primary-btn" disabled={!!busy || (!dirty && !meta.unpublished && meta.version > 0)} onClick={publish}>{busy === "publish" && <span className="spinner" />}เผยแพร่{meta.version ? ` v${meta.version + 1}` : ""}</button>
      </div>
    </div>
  );
}
