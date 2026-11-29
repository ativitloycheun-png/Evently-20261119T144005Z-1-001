"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { api, ApiError } from "./client-api";
import { Alert } from "./ui";
import { THEME_PRESETS } from "@/lib/theme";
import { fromBangkokInput, toBangkokInput } from "@/lib/time";

function defaults() {
  const s = new Date(); s.setDate(s.getDate() + 7); s.setMinutes(0, 0, 0);
  const st = toBangkokInput(new Date(s.getTime())).slice(0, 11) + "09:00";
  return { start: st, end: st.slice(0, 11) + "17:00" };
}
export default function CreateEventModal() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ name: "", description: "", location: "", preset: "violet", ...defaults() });
  const [busy, setBusy] = useState(false), [error, setError] = useState(""), [fields, setFields] = useState<Record<string, string>>({});
  const first = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const o = () => { setOpen(true); setError(""); setFields({}); setTimeout(() => first.current?.focus(), 50); };
    const k = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("open-create-event", o); window.addEventListener("keydown", k);
    return () => { window.removeEventListener("open-create-event", o); window.removeEventListener("keydown", k); };
  }, []);
  if (!open) return null;
  const set = (k: string, v: string) => setF((p) => ({ ...p, [k]: v }));
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setError(""); setFields({});
    try {
      const color = THEME_PRESETS.find((p) => p.key === f.preset)!.color;
      const r = await api<{ event: { id: string } }>("/api/events", { body: { name: f.name, description: f.description, location: f.location || null, startsAt: fromBangkokInput(f.start).toISOString(), endsAt: fromBangkokInput(f.end).toISOString(), themeColor: color, themePreset: f.preset } });
      setOpen(false); router.push(`/admin/events/${r.event.id}`); router.refresh();
    } catch (err) { if (err instanceof ApiError) { setError(err.message); setFields(err.fields ?? {}); } else setError("เกิดข้อผิดพลาด"); }
    finally { setBusy(false); }
  }
  return (
    <div className="modal-backdrop open" onMouseDown={(e) => e.target === e.currentTarget && setOpen(false)}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="cm-title">
        <div className="modal-head"><h2 id="cm-title">สร้าง Event ใหม่</h2><button className="close-btn" onClick={() => setOpen(false)} aria-label="ปิด">×</button></div>
        <form onSubmit={submit}>
          {error && <div className="mb-m"><Alert kind="error">{error}</Alert></div>}
          <div className="modal-field"><label htmlFor="cm-name">ชื่อ Event *</label><input ref={first} id="cm-name" className="field" required minLength={2} placeholder="เช่น Creative Expo 2026" value={f.name} onChange={(e) => set("name", e.target.value)} aria-invalid={!!fields.name} />{fields.name && <span className="field-error">{fields.name}</span>}</div>
          <div className="modal-grid">
            <div className="modal-field"><label htmlFor="cm-s">เริ่มต้น (เวลาไทย) *</label><input id="cm-s" className="field" type="datetime-local" required value={f.start} onChange={(e) => set("start", e.target.value)} /></div>
            <div className="modal-field"><label htmlFor="cm-e">สิ้นสุด (เวลาไทย) *</label><input id="cm-e" className="field" type="datetime-local" required value={f.end} onChange={(e) => set("end", e.target.value)} aria-invalid={!!fields.endsAt} />{fields.endsAt && <span className="field-error">{fields.endsAt}</span>}</div>
          </div>
          <div className="modal-grid">
            <div className="modal-field"><label htmlFor="cm-t">Theme</label><select id="cm-t" className="field" value={f.preset} onChange={(e) => set("preset", e.target.value)}>{THEME_PRESETS.map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}</select></div>
            <div className="modal-field"><label htmlFor="cm-l">สถานที่</label><input id="cm-l" className="field" value={f.location} onChange={(e) => set("location", e.target.value)} /></div>
          </div>
          <div className="modal-field"><label htmlFor="cm-d">รายละเอียด</label><textarea id="cm-d" className="field" rows={3} placeholder="รายละเอียดสั้น ๆ ของงาน" value={f.description} onChange={(e) => set("description", e.target.value)} /></div>
          <p className="hint" style={{ marginBottom: 12 }}>Event ใหม่จะเป็นฉบับร่าง ยังไม่เปิดให้ผู้เข้าร่วมเห็นจนกว่าคุณจะเผยแพร่</p>
          <div className="modal-actions"><button type="button" className="secondary-btn" onClick={() => setOpen(false)}>ยกเลิก</button><button className="primary-btn" disabled={busy}>{busy && <span className="spinner" />}สร้าง Event</button></div>
        </form>
      </div>
    </div>
  );
}
