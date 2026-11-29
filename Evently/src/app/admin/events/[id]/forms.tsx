"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, ApiError, upload } from "@/components/client-api";
import { DynamicFields, Toggle } from "@/components/FormControls";
import { useToast } from "@/components/Toast";
import { Alert } from "@/components/ui";
import { FIELD_TYPE_LABEL, validateFieldDefs, type FieldDef } from "@/domain/registrationFields";
import { HEX, THEME_PRESETS, themeVars } from "@/lib/theme";
import { fromBangkokInput, toBangkokInput } from "@/lib/time";

type Ev = {
  id: string; name: string; slug: string; description: string; location: string | null; status: "draft" | "published" | "archived";
  startsAt: string; endsAt: string; registrationOpensAt: string | null; registrationClosesAt: string | null; surveyOpensAt: string | null; surveyClosesAt: string | null;
  duplicatePolicy: string; privacyText: string; consentVersion: number; logoUrl: string | null; bannerConfig: { url: string; alt: string }[]; themeConfig: { color: string; preset?: string };
};
const errMsg = (e: unknown) => (e instanceof ApiError ? e.message : "เกิดข้อผิดพลาด");

export function StatusControl({ id, status }: { id: string; status: Ev["status"] }) {
  const router = useRouter(), toast = useToast();
  const [busy, setBusy] = useState(false);
  async function set(next: Ev["status"], msg: string) {
    setBusy(true);
    try { await api(`/api/events/${id}`, { method: "PATCH", body: { status: next } }); toast(msg); router.refresh(); } catch (e) { toast(errMsg(e)); } finally { setBusy(false); }
  }
  async function del() {
    if (!confirm("ลบ Event นี้ถาวร? (ลบได้เฉพาะ Event ที่ยังไม่มีข้อมูลผู้ลงทะเบียน)")) return;
    setBusy(true);
    try { await api(`/api/events/${id}`, { method: "DELETE" }); router.replace("/admin/events"); router.refresh(); } catch (e) { toast(errMsg(e)); setBusy(false); }
  }
  return (
    <>
      {status !== "published" && <button className="primary-btn" disabled={busy} onClick={() => set("published", "เผยแพร่ Event แล้ว")}>{status === "archived" ? "กู้คืนและเผยแพร่" : "เผยแพร่"}</button>}
      {status === "published" && <button className="secondary-btn" disabled={busy} onClick={() => confirm("ยกเลิกเผยแพร่? หน้าสาธารณะและ QR จะใช้งานไม่ได้ชั่วคราว") && set("draft", "กลับเป็นฉบับร่างแล้ว")}>ยกเลิกเผยแพร่</button>}
      {status !== "archived" && <button className="secondary-btn" disabled={busy} onClick={() => confirm("เก็บ Event เข้าคลัง? จะปิดรับข้อมูลใหม่ทั้งหมด") && set("archived", "เก็บเข้าคลังแล้ว")}>เก็บเข้าคลัง</button>}
      <button className="danger-btn secondary-btn" disabled={busy} onClick={del}>ลบ</button>
    </>
  );
}

const iso = (local: string) => (local ? fromBangkokInput(local).toISOString() : null);

export function GeneralForm({ event: e, readOnly }: { event: Ev; readOnly: boolean }) {
  const router = useRouter(), toast = useToast();
  const [f, setF] = useState({
    name: e.name, slug: e.slug, description: e.description, location: e.location ?? "", starts: toBangkokInput(e.startsAt), ends: toBangkokInput(e.endsAt),
    ro: toBangkokInput(e.registrationOpensAt), rc: toBangkokInput(e.registrationClosesAt), so: toBangkokInput(e.surveyOpensAt), sc: toBangkokInput(e.surveyClosesAt),
    dup: e.duplicatePolicy, privacy: e.privacyText,
  });
  const [busy, setBusy] = useState(false), [error, setError] = useState(""), [fe, setFe] = useState<Record<string, string>>({});
  const set = (k: string, v: string) => setF((p) => ({ ...p, [k]: v }));
  async function save(ev: React.FormEvent) {
    ev.preventDefault(); setBusy(true); setError(""); setFe({});
    try {
      await api(`/api/events/${e.id}`, { method: "PATCH", body: {
        name: f.name, ...(f.slug !== e.slug ? { slug: f.slug } : {}), description: f.description, location: f.location || null, startsAt: iso(f.starts), endsAt: iso(f.ends),
        registrationOpensAt: iso(f.ro), registrationClosesAt: iso(f.rc), surveyOpensAt: iso(f.so), surveyClosesAt: iso(f.sc), duplicatePolicy: f.dup, privacyText: f.privacy,
      } });
      toast("บันทึกข้อมูล Event แล้ว"); router.refresh();
    } catch (x) { setError(errMsg(x)); if (x instanceof ApiError) setFe(x.fields ?? {}); } finally { setBusy(false); }
  }
  const E = ({ k }: { k: string }) => (fe[k] ? <span className="field-error">{fe[k]}</span> : null);
  return (
    <form onSubmit={save}>
      <fieldset disabled={readOnly || busy} style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>
        {error && <div className="mb-m"><Alert kind="error">{error}</Alert></div>}
        <div className="card">
          <div className="card-head"><div><h3>รายละเอียด Event</h3><p>ข้อมูลที่แสดงบน Kiosk และหน้าลงทะเบียน</p></div></div>
          <div className="form-row"><label htmlFor="g-name">ชื่อ Event *</label><input id="g-name" className="field" required value={f.name} onChange={(x) => set("name", x.target.value)} /><E k="name" /></div>
          <div className="form-row"><label htmlFor="g-slug">Slug (ส่วนของลิงก์)</label><input id="g-slug" className="field" value={f.slug} disabled={e.status !== "draft"} onChange={(x) => set("slug", x.target.value.toLowerCase())} aria-invalid={!!fe.slug} /><span className="hint">{e.status === "draft" ? "เปลี่ยนได้จนกว่าจะเผยแพร่ — หลังเผยแพร่จะล็อกเพื่อไม่ให้ QR ที่พิมพ์ไปแล้วใช้ไม่ได้" : "ล็อกแล้วเพราะ Event ถูกเผยแพร่แล้ว"}</span><E k="slug" /></div>
          <div className="form-row"><label htmlFor="g-desc">รายละเอียด</label><textarea id="g-desc" className="field" rows={4} value={f.description} onChange={(x) => set("description", x.target.value)} /></div>
          <div className="form-row"><label htmlFor="g-loc">สถานที่</label><input id="g-loc" className="field" value={f.location} onChange={(x) => set("location", x.target.value)} /></div>
          <div className="grid-2">
            <div className="form-row"><label htmlFor="g-s">เริ่ม (เวลาไทย) *</label><input id="g-s" className="field" type="datetime-local" required value={f.starts} onChange={(x) => set("starts", x.target.value)} /></div>
            <div className="form-row"><label htmlFor="g-e">สิ้นสุด (เวลาไทย) *</label><input id="g-e" className="field" type="datetime-local" required value={f.ends} onChange={(x) => set("ends", x.target.value)} /><E k="endsAt" /></div>
          </div>
        </div>
        <div className="card">
          <div className="card-head"><div><h3>ช่วงเวลาเปิดรับ</h3><p>เวลาไทย (Asia/Bangkok) — เว้นว่างเพื่อใช้ค่าเริ่มต้น</p></div></div>
          <div className="grid-2">
            <div className="form-row"><label htmlFor="g-ro">เปิดลงทะเบียน</label><input id="g-ro" className="field" type="datetime-local" value={f.ro} onChange={(x) => set("ro", x.target.value)} /><span className="hint">ว่าง = เปิดทันทีที่เผยแพร่</span></div>
            <div className="form-row"><label htmlFor="g-rc">ปิดลงทะเบียน</label><input id="g-rc" className="field" type="datetime-local" value={f.rc} onChange={(x) => set("rc", x.target.value)} /><span className="hint">ว่าง = ปิดเมื่อ Event สิ้นสุด</span><E k="registrationClosesAt" /></div>
            <div className="form-row"><label htmlFor="g-so">เปิดแบบสอบถาม</label><input id="g-so" className="field" type="datetime-local" value={f.so} onChange={(x) => set("so", x.target.value)} /><span className="hint">ว่าง = เปิดตั้งแต่ Event เริ่ม</span></div>
            <div className="form-row"><label htmlFor="g-sc">ปิดแบบสอบถาม</label><input id="g-sc" className="field" type="datetime-local" value={f.sc} onChange={(x) => set("sc", x.target.value)} /><span className="hint">ว่าง = ไม่ปิดจนกว่าจะกดปิดเอง</span><E k="surveyClosesAt" /></div>
          </div>
        </div>
        <div className="card">
          <div className="card-head"><div><h3>ความเป็นส่วนตัวและการลงทะเบียนซ้ำ</h3><p>ข้อความยินยอมปัจจุบัน: เวอร์ชัน {e.consentVersion}</p></div></div>
          <div className="form-row"><label htmlFor="g-dup">นโยบายป้องกันลงทะเบียนซ้ำ</label><select id="g-dup" className="field" value={f.dup} onChange={(x) => set("dup", x.target.value)}><option value="email">หนึ่งอีเมลต่อหนึ่งงาน (ต้องมีฟิลด์อีเมล)</option><option value="none">ไม่ตรวจสอบ</option></select></div>
          <div className="form-row"><label htmlFor="g-pv">ข้อความยินยอม (Consent / Privacy)</label><textarea id="g-pv" className="field" rows={3} value={f.privacy} onChange={(x) => set("privacy", x.target.value)} /><span className="hint">เมื่อแก้ไขข้อความ ระบบจะเพิ่มเลขเวอร์ชันและบันทึกกับการลงทะเบียนครั้งถัดไป</span><E k="privacyText" /></div>
        </div>
      </fieldset>
      {!readOnly && <div className="sticky-save"><button className="primary-btn" disabled={busy}>{busy && <span className="spinner" />}บันทึกการเปลี่ยนแปลง</button></div>}
    </form>
  );
}

export function ThemeMediaForm({ event: e, readOnly }: { event: Ev; readOnly: boolean }) {
  const router = useRouter(), toast = useToast();
  const [color, setColor] = useState(e.themeConfig.color), [preset, setPreset] = useState<string | null>(e.themeConfig.preset ?? null);
  const [busy, setBusy] = useState(false), [alt, setAlt] = useState("");
  const vars = themeVars(color) as React.CSSProperties;
  async function run(fn: () => Promise<unknown>, ok: string) {
    setBusy(true);
    try { await fn(); toast(ok); router.refresh(); } catch (x) { toast(errMsg(x)); } finally { setBusy(false); }
  }
  const send = (kind: "logo" | "banner", file: File | undefined) => {
    if (!file) return;
    const fd = new FormData(); fd.set("kind", kind); fd.set("file", file); fd.set("alt", alt);
    run(() => upload(`/api/events/${e.id}/assets`, fd), kind === "logo" ? "อัปโหลดโลโก้แล้ว" : "เพิ่มภาพโฆษณาแล้ว").then(() => setAlt(""));
  };
  return (
    <>
      <div className="card" style={vars}>
        <div className="card-head"><div><h3>Theme</h3><p>สีหลักของหน้า Kiosk, ลงทะเบียน และแบบสอบถามของ Event นี้</p></div></div>
        <div className="swatches" role="group" aria-label="ชุดสี">
          {THEME_PRESETS.map((p) => <button key={p.key} type="button" className="swatch" disabled={readOnly} aria-pressed={preset === p.key} onClick={() => { setColor(p.color); setPreset(p.key); }}><i style={{ background: p.color }} />{p.label}</button>)}
        </div>
        <div className="row mt-m"><label htmlFor="tc" style={{ fontSize: 11, fontWeight: 800 }}>สีกำหนดเอง</label>
          <input id="tc" className="color-input" type="color" value={HEX.test(color) ? color : "#6558e8"} disabled={readOnly} onChange={(x) => { setColor(x.target.value); setPreset(null); }} />
          <code style={{ fontSize: 11 }}>{color}</code>
          <span className="primary-btn" aria-hidden style={{ pointerEvents: "none" }}>ตัวอย่างปุ่ม</span><span className="status live">ตัวอย่างป้ายสถานะ</span></div>
        {!readOnly && <div className="mt-m"><button className="primary-btn" disabled={busy} onClick={() => run(() => api(`/api/events/${e.id}`, { method: "PATCH", body: { themeColor: color, themePreset: preset } }), "บันทึก Theme แล้ว")}>บันทึก Theme</button></div>}
      </div>
      <div className="card">
        <div className="card-head"><div><h3>โลโก้</h3><p>PNG, JPG หรือ WebP ไม่เกิน 3 MB (แนะนำพื้นโปร่งใส/สี่เหลี่ยมจัตุรัส)</p></div></div>
        <div className="row">
          {e.logoUrl ? <div className="media-tile logo-tile" style={{ width: 160 }}><img src={e.logoUrl} alt="โลโก้ Event" /></div> : <div className="dropzone" style={{ width: 160 }}>ยังไม่มีโลโก้</div>}
          {!readOnly && <div><label className="secondary-btn" style={{ cursor: "pointer" }}>{e.logoUrl ? "เปลี่ยนโลโก้" : "อัปโหลดโลโก้"}<input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" disabled={busy} onChange={(x) => { send("logo", x.target.files?.[0]); x.target.value = ""; }} /></label>
            {e.logoUrl && <button className="danger-btn secondary-btn" style={{ marginLeft: 8 }} disabled={busy} onClick={() => run(() => api(`/api/events/${e.id}/assets`, { method: "DELETE", body: { kind: "logo" } }), "ลบโลโก้แล้ว")}>ลบ</button>}</div>}
        </div>
      </div>
      <div className="card">
        <div className="card-head"><div><h3>ภาพโฆษณา / Banner</h3><p>แสดงหมุนเวียนบนหน้า Kiosk (สูงสุด 6 ภาพ, อัตราส่วนแนะนำ 16:6)</p></div></div>
        {e.bannerConfig.length === 0 ? <div className="dropzone">ยังไม่มีภาพโฆษณา — Kiosk จะแสดงแบนเนอร์ตามสี Theme แทน</div> : (
          <div className="media-grid">{e.bannerConfig.map((b, i) => (
            <div className="media-tile" key={b.url}><img src={b.url} alt={b.alt || `ภาพโฆษณา ${i + 1}`} /><div className="meta"><span>{b.alt || `ภาพที่ ${i + 1}`}</span>{!readOnly && <button className="danger-btn secondary-btn" style={{ padding: "5px 9px" }} disabled={busy} onClick={() => run(() => api(`/api/events/${e.id}/assets`, { method: "DELETE", body: { kind: "banner", index: i } }), "ลบภาพแล้ว")}>ลบ</button>}</div></div>
          ))}</div>
        )}
        {!readOnly && e.bannerConfig.length < 6 && (
          <div className="row mt-m"><input className="field" style={{ maxWidth: 260 }} placeholder="คำอธิบายภาพ (alt text)" aria-label="คำอธิบายภาพ" value={alt} onChange={(x) => setAlt(x.target.value)} />
            <label className="primary-btn" style={{ cursor: "pointer" }}>{busy ? <span className="spinner" /> : "＋"} เพิ่มภาพ<input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" disabled={busy} onChange={(x) => { send("banner", x.target.files?.[0]); x.target.value = ""; }} /></label></div>
        )}
      </div>
    </>
  );
}

type FDef = Omit<FieldDef, "sortOrder"> & { sortOrder?: number };
const slugKey = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 30);

export function FieldsBuilder({ eventId, initial, readOnly, theme, privacyText }: { eventId: string; initial: FDef[]; readOnly: boolean; theme: string; privacyText: string }) {
  const router = useRouter(), toast = useToast();
  const [fields, setFields] = useState<FDef[]>(initial);
  const [busy, setBusy] = useState(false), [error, setError] = useState(""), [dirty, setDirty] = useState(false), [pv, setPv] = useState<Record<string, unknown>>({});
  const upd = (i: number, p: Partial<FDef>) => { setFields((a) => a.map((f, j) => (j === i ? { ...f, ...p } : f))); setDirty(true); };
  const move = (i: number, d: -1 | 1) => { setFields((a) => { const b = [...a]; const j = i + d; if (j < 0 || j >= b.length) return a; [b[i], b[j]] = [b[j], b[i]]; return b; }); setDirty(true); };
  const add = () => {
    let n = fields.length + 1, key = `field_${n}`;
    while (fields.some((f) => f.key === key)) key = `field_${++n}`;
    setFields([...fields, { key, label: "ฟิลด์ใหม่", type: "text", options: [], config: {}, required: false, enabled: true }]); setDirty(true);
  };
  async function save() {
    const problem = validateFieldDefs(fields.map((f, i) => ({ ...f, sortOrder: i })) as FieldDef[]);
    if (problem) { setError(problem); return; }
    setBusy(true); setError("");
    try { await api(`/api/events/${eventId}/fields`, { method: "PUT", body: { fields } }); toast("บันทึกฟอร์มลงทะเบียนแล้ว"); setDirty(false); router.refresh(); } catch (x) { setError(errMsg(x)); } finally { setBusy(false); }
  }
  const preview = fields.map((f, i) => ({ ...f, sortOrder: i })) as FieldDef[];
  return (
    <div className="builder-layout" style={{ display: "grid", gridTemplateColumns: "minmax(0,1.3fr) minmax(0,1fr)", gap: 20, alignItems: "start" }}>
      <div>
        {error && <div className="mb-m"><Alert kind="error">{error}</Alert></div>}
        <div className="card">
          <div className="card-head"><div><h3>ฟิลด์ที่ต้องการเก็บ</h3><p>เปิด/ปิด กำหนดบังคับกรอก และจัดลำดับ — หน้าลงทะเบียนจริงอ่านค่านี้โดยตรง</p></div></div>
          {fields.map((f, i) => (
            <div className={`builder-item${f.enabled ? "" : " off"}`} key={f.key}>
              <div className="item-head">
                <div className="icon-actions" role="group" aria-label={`ลำดับ ${f.label}`}>
                  <button type="button" className="action-icon" disabled={readOnly || i === 0} onClick={() => move(i, -1)} aria-label="เลื่อนขึ้น">↑</button>
                  <button type="button" className="action-icon" disabled={readOnly || i === fields.length - 1} onClick={() => move(i, 1)} aria-label="เลื่อนลง">↓</button>
                </div>
                <div className="grow"><strong style={{ fontSize: 12 }}>{f.label || "(ไม่มีชื่อ)"}</strong> <span className="chip">{FIELD_TYPE_LABEL[f.type]}</span> <span className="chip">{f.key}</span></div>
                <div className="switch-row"><Toggle on={f.enabled} label={`แสดงฟิลด์ ${f.label}`} disabled={readOnly} onChange={(v) => upd(i, { enabled: v })} />แสดง</div>
                <div className="switch-row"><Toggle on={f.required} label={`บังคับกรอก ${f.label}`} disabled={readOnly || !f.enabled} onChange={(v) => upd(i, { required: v })} />บังคับ</div>
                {!readOnly && <button type="button" className="action-icon" aria-label={`ลบ ${f.label}`} onClick={() => { setFields(fields.filter((_, j) => j !== i)); setDirty(true); }}>🗑</button>}
              </div>
              <div className="grid-2">
                <div className="form-row"><label htmlFor={`l-${i}`}>ชื่อที่แสดง</label><input id={`l-${i}`} className="field" disabled={readOnly} value={f.label} onChange={(x) => upd(i, { label: x.target.value })} /></div>
                <div className="form-row"><label htmlFor={`t-${i}`}>ชนิดข้อมูล</label><select id={`t-${i}`} className="field" disabled={readOnly} value={f.type} onChange={(x) => upd(i, { type: x.target.value as FDef["type"] })}>{Object.entries(FIELD_TYPE_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
              </div>
              {(f.type === "select" || f.type === "radio") && <div className="form-row"><label htmlFor={`o-${i}`}>ตัวเลือก (บรรทัดละ 1 ตัวเลือก)</label><textarea id={`o-${i}`} className="field" rows={4} disabled={readOnly} value={f.options.join("\n")} onChange={(x) => upd(i, { options: x.target.value.split("\n") })} /></div>}
              {f.type === "number" && <div className="grid-2"><div className="form-row"><label htmlFor={`mn-${i}`}>ค่าต่ำสุด</label><input id={`mn-${i}`} className="field" type="number" disabled={readOnly} value={f.config.min ?? ""} onChange={(x) => upd(i, { config: { ...f.config, min: x.target.value === "" ? undefined : Number(x.target.value) } })} /></div><div className="form-row"><label htmlFor={`mx-${i}`}>ค่าสูงสุด</label><input id={`mx-${i}`} className="field" type="number" disabled={readOnly} value={f.config.max ?? ""} onChange={(x) => upd(i, { config: { ...f.config, max: x.target.value === "" ? undefined : Number(x.target.value) } })} /></div></div>}
              {!initial.some((x) => x.key === f.key) && !readOnly && <div className="form-row"><label htmlFor={`k-${i}`}>คีย์ข้อมูล (ตั้งได้ก่อนบันทึกครั้งแรก)</label><input id={`k-${i}`} className="field" value={f.key} onChange={(x) => upd(i, { key: slugKey(x.target.value) || "field" })} /></div>}
            </div>
          ))}
          {fields.length === 0 && <div className="empty-note">ยังไม่มีฟิลด์ — ผู้ลงทะเบียนจะไม่ต้องกรอกอะไรเลย</div>}
          {!readOnly && <button type="button" className="secondary-btn" onClick={add}>＋ เพิ่มฟิลด์</button>}
        </div>
      </div>
      <div className="card" style={{ ...themeVars(theme), position: "sticky", top: 90 } as React.CSSProperties}>
        <div className="card-head"><div><h3>ตัวอย่างฟอร์ม (Preview)</h3><p>ตรงกับที่ผู้เข้าร่วมเห็น — ยังไม่ส่งข้อมูลจริง</p></div></div>
        <DynamicFields fields={preview} values={pv} onChange={(k, v) => setPv((p) => ({ ...p, [k]: v }))} />
        <label className="consent-line" style={{ display: "flex", gap: 8, fontSize: 10, color: "#7b849a" }}><input type="checkbox" disabled /> {privacyText}</label>
        <button className="primary-btn" style={{ width: "100%", marginTop: 14 }} disabled>ลงทะเบียน</button>
      </div>
      {!readOnly && <div className="sticky-save" style={{ gridColumn: "1 / -1" }}>{dirty && <span className="muted" style={{ fontSize: 11 }}>มีการแก้ไขที่ยังไม่บันทึก</span>}<button className="primary-btn" disabled={busy || !dirty} onClick={save}>{busy && <span className="spinner" />}บันทึกฟอร์ม</button></div>}
    </div>
  );
}

export function TeamForm({ eventId, users, assigned }: { eventId: string; users: { id: string; name: string; email: string; role: string }[]; assigned: string[] }) {
  const router = useRouter(), toast = useToast();
  const [sel, setSel] = useState(new Set(assigned)), [busy, setBusy] = useState(false);
  async function save() { setBusy(true); try { await api(`/api/events/${eventId}/admins`, { method: "PUT", body: { userIds: [...sel] } }); toast("บันทึกผู้ดูแลแล้ว"); router.refresh(); } catch (e) { toast(errMsg(e)); } finally { setBusy(false); } }
  return (
    <div className="card">
      <div className="card-head"><div><h3>ผู้ดูแล Event นี้</h3><p>Event Manager แก้ไขได้ · Report Viewer ดูรายงานได้อย่างเดียว · Super Admin เข้าถึงทุก Event อยู่แล้ว</p></div></div>
      {users.length === 0 ? <div className="empty-note">ยังไม่มีผู้ใช้ — สร้างได้ที่เมนู “ผู้ดูแลระบบ”</div> : users.map((u) => (
        <label key={u.id} className="radio-choice" style={{ display: "flex", marginBottom: 8, gap: 10 }}>
          <input type="checkbox" checked={sel.has(u.id)} onChange={(x) => setSel((s) => { const n = new Set(s); x.target.checked ? n.add(u.id) : n.delete(u.id); return n; })} />
          <span><strong>{u.name}</strong> <span className="muted">{u.email}</span> <span className="chip">{u.role === "event_manager" ? "Event Manager" : "Report Viewer"}</span></span>
        </label>
      ))}
      <button className="primary-btn mt-s" disabled={busy} onClick={save}>บันทึก</button>
    </div>
  );
}

export function CopyButton({ text }: { text: string }) {
  const toast = useToast();
  return <button type="button" className="secondary-btn" onClick={async () => { try { await navigator.clipboard.writeText(text); toast("คัดลอกลิงก์แล้ว"); } catch { toast("คัดลอกไม่สำเร็จ — เลือกข้อความแล้วคัดลอกเอง"); } }}>คัดลอกลิงก์</button>;
}
export function PrintButton() { return <button type="button" className="secondary-btn" onClick={() => window.print()}>พิมพ์หน้านี้ (QR)</button>; }
