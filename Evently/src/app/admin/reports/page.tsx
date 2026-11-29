import Link from "next/link";
import { Empty, PageHead, StatusBadge } from "@/components/ui";
import { getDb } from "@/db";
import { requireActor } from "@/lib/session";
import { chartPalette } from "@/lib/theme";
import { formatDateTime } from "@/lib/time";
import { listEvents } from "@/services/events";
import { eventReport } from "@/services/reports";
import { ReportPicker } from "./ReportPicker";

export const metadata = { title: "รายงานผล" };
export const dynamic = "force-dynamic";

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ event?: string; page?: string; field?: string }> }) {
  const sp = await searchParams;
  const actor = await requireActor();
  const db = getDb();
  const events = await listEvents(db, actor);
  if (events.length === 0) return <><PageHead tag="REPORTS" title="รายงานผล" /><Empty>ยังไม่มี Event ที่คุณเข้าถึงได้</Empty></>;
  const sel = events.find((r) => r.event.id === sp.event)?.event ?? events[0].event;
  const rep = await eventReport(db, actor, sel.id, { page: Number(sp.page) || 1, fieldKey: sp.field });
  const k = rep.kpis, pal = chartPalette(rep.event.themeConfig.color);
  const base = `/admin/reports?event=${sel.id}`;
  const exp = (dataset: string, format: string) => `/api/events/${sel.id}/export?dataset=${dataset}&format=${format}`;
  const maxT = Math.max(1, ...rep.trend.map((t) => t.count));
  const bTotal = rep.breakdown.reduce((s, x) => s + x.count, 0);
  let acc = 0;
  const conic = bTotal ? rep.breakdown.map((b, i) => { const a = acc / bTotal * 100; acc += b.count; return `${pal[i % pal.length]} ${a}% ${acc / bTotal * 100}%`; }).join(", ") : "#eef0f6 0 100%";
  const cols = rep.fields.filter((f) => f.enabled).slice(0, 4);
  return (
    <>
      <PageHead tag="REPORTS" title="รายงานผล" desc="เวลาทั้งหมดแสดงเป็น Asia/Bangkok"
        actions={<div className="row"><ReportPicker events={events.map((r) => ({ id: r.event.id, name: r.event.name }))} value={sel.id} />
          <a className="secondary-btn" href={exp("registrations", "csv")}>CSV ผู้ลงทะเบียน</a><a className="secondary-btn" href={exp("registrations", "xlsx")}>XLSX ผู้ลงทะเบียน</a><a className="secondary-btn" href={exp("survey", "csv")}>CSV แบบสอบถาม</a><a className="secondary-btn" href={exp("survey", "xlsx")}>XLSX แบบสอบถาม</a></div>} />
      <div className="row mb-m"><strong>{sel.name}</strong><StatusBadge status={rep.status} /></div>
      <section className="stats">
        <div className="stat-card"><div className="stat-top">ผู้ลงทะเบียน <span className="stat-icon purple">♙</span></div><div className="stat-number">{k.registrations.toLocaleString()}</div><div className="stat-foot">ทั้งหมดของ Event นี้</div></div>
        <div className="stat-card"><div className="stat-top">คำตอบแบบสอบถาม <span className="stat-icon orange">☷</span></div><div className="stat-number">{k.responses.toLocaleString()}</div><div className="stat-foot">ผูกกับผู้ลงทะเบียน {k.linkedResponses.toLocaleString()} · ไม่ระบุตัวตน {(k.responses - k.linkedResponses).toLocaleString()}</div></div>
        <div className="stat-card"><div className="stat-top">อัตราการตอบ <span className="stat-icon green">%</span></div><div className="stat-number">{k.responseRate === null ? "—" : `${k.responseRate}%`}</div><div className="stat-foot">ผู้ลงทะเบียนที่ตอบ ÷ ผู้ลงทะเบียนทั้งหมด</div></div>
        <div className="stat-card"><div className="stat-top">คะแนนเฉลี่ย <span className="stat-icon blue">★</span></div><div className="stat-number">{k.avgRating ?? "—"}</div><div className="stat-foot">จากคำถามคะแนนข้อแรก</div></div>
      </section>
      <section className="dashboard-grid">
        <div className="card"><div className="card-head"><div><h3>ผู้ลงทะเบียนรายวัน</h3><p>31 วันล่าสุดที่มีข้อมูล</p></div></div>
          {rep.trend.length === 0 ? <Empty>ยังไม่มีผู้ลงทะเบียน</Empty> : <div className="bar-chart scroll" role="img" aria-label="กราฟผู้ลงทะเบียนรายวัน">{rep.trend.map((t) => <div className="bar-group" key={t.day} style={{ minWidth: 26 }}><div className="bar a" style={{ height: `${(t.count / maxT) * 100}%` }} title={`${t.day}: ${t.count}`} /><span className="bar-label">{t.day.slice(8)}</span></div>)}</div>}</div>
        <div className="card"><div className="card-head"><div><h3>สัดส่วนผู้ลงทะเบียน</h3>{rep.choiceFields.length > 1 && <p><span className="row" style={{ gap: 6 }}>{rep.choiceFields.map((f) => <Link key={f.key} className={`filter-pill${f.key === rep.breakdownField?.key ? " active" : ""}`} href={`${base}&field=${f.key}`}>{f.label}</Link>)}</span></p>}</div></div>
          {!rep.breakdownField || bTotal === 0 ? <Empty>{rep.breakdownField ? "ยังไม่มีข้อมูล" : "ไม่มีฟิลด์ตัวเลือกในฟอร์มนี้"}</Empty> : (
            <div className="donut-wrap"><div className="donut" style={{ background: `conic-gradient(${conic})` }} role="img" aria-label={`สัดส่วนตาม ${rep.breakdownField.label}`}><div className="donut-center"><strong>{bTotal}</strong><span>คน</span></div></div>
              <div className="legend-list">{rep.breakdown.map((b, i) => <div className="legend-line" key={b.label}><span><i className="legend-dot" style={{ background: pal[i % pal.length] }} />{b.label}</span><b>{bTotal ? Math.round((b.count / bTotal) * 100) : 0}%</b></div>)}</div></div>)}</div>
      </section>
      <div className="card mt-m"><div className="card-head"><div><h3>สรุปผลแบบสอบถาม</h3><p>รวมทุกเวอร์ชันที่เผยแพร่ (คำถามที่ถูกลบภายหลังยังแสดงตามเวอร์ชันเดิม)</p></div></div>
        {rep.questions.length === 0 ? <Empty>ยังไม่มีแบบสอบถามที่เผยแพร่</Empty> : rep.questions.map((q) => (
          <div className="q-report" key={q.id}><h4>{q.title}</h4><div className="muted" style={{ fontSize: 10, marginBottom: 10 }}>{q.typeLabel} · {q.summary.total.toLocaleString()} คำตอบ</div>
            {q.summary.kind === "choice" && <div className="h-bars">{q.summary.counts.map((c) => <div className="h-bar" key={c.label}><span>{c.label}</span><div className="track"><div className="fill" style={{ width: `${q.summary.kind === "choice" && q.summary.total ? (c.count / q.summary.total) * 100 : 0}%` }} /></div><b>{c.count}</b></div>)}</div>}
            {q.summary.kind === "rating" && <><div style={{ fontSize: 22, fontWeight: 800 }}>{q.summary.average ?? "—"} <span className="muted" style={{ fontSize: 11, fontWeight: 400 }}>/ {q.summary.scaleMax}</span></div><div className="h-bars mt-s">{q.summary.distribution.map((c) => <div className="h-bar" key={c.value}><span>{c.value} คะแนน</span><div className="track"><div className="fill" style={{ width: `${q.summary.kind === "rating" && q.summary.total ? (c.count / q.summary.total) * 100 : 0}%` }} /></div><b>{c.count}</b></div>)}</div></>}
            {q.summary.kind === "text" && (q.summary.samples.length ? q.summary.samples.slice(0, 5).map((s, i) => <div className="sample" key={i}>{s}</div>) : <span className="muted" style={{ fontSize: 11 }}>ยังไม่มีคำตอบ</span>)}
          </div>))}</div>
      <div className="card table-card mt-m"><div className="card-head" style={{ padding: "18px 20px 0" }}><div><h3>ผู้ลงทะเบียน</h3><p>{rep.table.total.toLocaleString()} รายการ · หน้า {rep.table.page}/{rep.table.pages}</p></div></div>
        {rep.table.rows.length === 0 ? <div style={{ padding: 20 }}><Empty>ยังไม่มีผู้ลงทะเบียน</Empty></div> : <div className="table-wrap"><table className="data-table">
          <thead><tr><th>เวลา</th>{cols.map((c) => <th key={c.key}>{c.label}</th>)}<th>ตอบแบบสอบถาม</th></tr></thead>
          <tbody>{rep.table.rows.map((r) => <tr key={r.id}><td>{formatDateTime(r.submittedAt)}</td>{cols.map((c) => <td key={c.key}>{String(r.data[c.key] ?? "—")}</td>)}<td>{r.responded ? "✓" : "—"}</td></tr>)}</tbody></table></div>}
        <div className="pager" style={{ padding: "0 20px 16px" }}>{rep.table.page > 1 && <Link className="secondary-btn" href={`${base}&page=${rep.table.page - 1}${sp.field ? `&field=${sp.field}` : ""}`}>← ก่อนหน้า</Link>}{rep.table.page < rep.table.pages && <Link className="secondary-btn" href={`${base}&page=${rep.table.page + 1}${sp.field ? `&field=${sp.field}` : ""}`}>ถัดไป →</Link>}</div></div>
    </>
  );
}
