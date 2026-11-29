"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, ApiError } from "@/components/client-api";
import { useToast } from "@/components/Toast";
import { Alert } from "@/components/ui";

type U = { id: string; name: string; email: string; role: string; status: string; eventCount: number; createdAt: string };
const ROLES = [["super_admin", "Super Admin"], ["event_manager", "Event Manager"], ["report_viewer", "Report Viewer"]] as const;

export function UsersManager({ users, me }: { users: U[]; me: string }) {
  const router = useRouter(), toast = useToast();
  const [form, setForm] = useState({ name: "", email: "", password: "", role: "event_manager" });
  const [error, setError] = useState(""), [fe, setFe] = useState<Record<string, string>>({}), [busy, setBusy] = useState(false);
  async function run(fn: () => Promise<unknown>, ok: string) { try { await fn(); toast(ok); router.refresh(); return true; } catch (e) { toast(e instanceof ApiError ? e.message : "เกิดข้อผิดพลาด"); return false; } }
  async function create(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setError(""); setFe({});
    try { await api("/api/users", { body: form }); toast("สร้างผู้ใช้แล้ว"); setForm({ name: "", email: "", password: "", role: "event_manager" }); router.refresh(); }
    catch (x) { if (x instanceof ApiError) { setError(x.message); setFe(x.fields ?? {}); } else setError("เกิดข้อผิดพลาด"); } finally { setBusy(false); }
  }
  async function reset(u: U) {
    const pw = prompt(`ตั้งรหัสผ่านใหม่ให้ ${u.name} (อย่างน้อย 10 ตัวอักษร) — ผู้ใช้จะถูกออกจากระบบทุกอุปกรณ์`);
    if (pw) await run(() => api(`/api/users/${u.id}`, { method: "PATCH", body: { password: pw } }), "ตั้งรหัสผ่านใหม่แล้ว");
  }
  return (
    <>
      <div className="card table-card"><div className="table-wrap"><table className="data-table">
        <thead><tr><th>ชื่อ</th><th>อีเมล</th><th>บทบาท</th><th>Event ที่ดูแล</th><th>สถานะ</th><th /></tr></thead>
        <tbody>{users.map((u) => (
          <tr key={u.id}><td><strong>{u.name}</strong>{u.id === me && <span className="chip" style={{ marginLeft: 6 }}>คุณ</span>}</td><td>{u.email}</td>
            <td><select className="period" aria-label={`บทบาทของ ${u.name}`} value={u.role} disabled={u.id === me} onChange={(e) => run(() => api(`/api/users/${u.id}`, { method: "PATCH", body: { role: e.target.value } }), "เปลี่ยนบทบาทแล้ว")}>{ROLES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></td>
            <td>{u.role === "super_admin" ? "ทั้งหมด" : u.eventCount}</td>
            <td><span className={`status ${u.status === "active" ? "live" : "ended"}`}>{u.status === "active" ? "ใช้งาน" : "ปิดใช้งาน"}</span></td>
            <td style={{ whiteSpace: "nowrap", textAlign: "right" }}><button className="secondary-btn" onClick={() => reset(u)}>รีเซ็ตรหัสผ่าน</button>{u.id !== me && <button className="secondary-btn" style={{ marginLeft: 6 }} onClick={() => run(() => api(`/api/users/${u.id}`, { method: "PATCH", body: { status: u.status === "active" ? "disabled" : "active" } }), "อัปเดตสถานะแล้ว")}>{u.status === "active" ? "ปิดใช้งาน" : "เปิดใช้งาน"}</button>}</td></tr>))}</tbody></table></div></div>
      <form className="card mt-m" onSubmit={create}>
        <div className="card-head"><div><h3>เพิ่มผู้ดูแล</h3><p>ส่งรหัสผ่านเริ่มต้นให้ผู้ใช้ผ่านช่องทางที่ปลอดภัย</p></div></div>
        {error && <div className="mb-m"><Alert kind="error">{error}</Alert></div>}
        <div className="grid-2">
          <div className="form-row"><label htmlFor="u-n">ชื่อ</label><input id="u-n" className="field" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
          <div className="form-row"><label htmlFor="u-e">อีเมล</label><input id="u-e" className="field" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} aria-invalid={!!fe.email} />{fe.email && <span className="field-error">{fe.email}</span>}</div>
          <div className="form-row"><label htmlFor="u-p">รหัสผ่านเริ่มต้น (≥ 10 ตัวอักษร)</label><input id="u-p" className="field" type="password" autoComplete="new-password" required minLength={10} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />{fe.password && <span className="field-error">{fe.password}</span>}</div>
          <div className="form-row"><label htmlFor="u-r">บทบาท</label><select id="u-r" className="field" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>{ROLES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
        </div>
        <button className="primary-btn" disabled={busy}>{busy && <span className="spinner" />}เพิ่มผู้ใช้</button>
      </form>
    </>
  );
}
