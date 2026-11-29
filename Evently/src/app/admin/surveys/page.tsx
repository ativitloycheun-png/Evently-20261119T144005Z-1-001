import Link from "next/link";
import { Empty, PageHead } from "@/components/ui";
import { getDb } from "@/db";
import { requireActor } from "@/lib/session";
import { listEvents } from "@/services/events";
import { surveyOverview } from "@/services/surveys";
import { redirect } from "next/navigation";

export const metadata = { title: "แบบสอบถาม" };
const L: Record<string, [string, string]> = { draft: ["ฉบับร่าง", "ended"], published: ["เปิดรับคำตอบ", "live"], closed: ["ปิดรับคำตอบ", "ended"] };
export default async function SurveysPage() {
  const actor = await requireActor();
  if (actor.role === "report_viewer") redirect("/admin/reports");
  const db = getDb();
  const rows = await listEvents(db, actor);
  const ov = await surveyOverview(db, rows);
  return (
    <>
      <PageHead tag="SURVEY BUILDER" title="แบบสอบถาม" desc="แต่ละ Event มีแบบสอบถามของตัวเอง — เลือก Event เพื่อสร้างและเผยแพร่" />
      {rows.length === 0 ? <Empty>ยังไม่มี Event</Empty> : (
        <div className="card table-card"><div className="table-wrap"><table className="data-table">
          <thead><tr><th>Event</th><th>สถานะแบบสอบถาม</th><th>เวอร์ชันที่เผยแพร่</th><th>คำตอบ</th><th /></tr></thead>
          <tbody>{rows.map((r) => { const s = ov.get(r.event.id); const [label, cls] = s ? L[s.status] : ["ยังไม่ได้สร้าง", "ended"]; return (
            <tr key={r.event.id}><td><strong>{r.event.name}</strong></td><td><span className={`status ${cls}`}>{label}</span></td><td>{s?.version ? `v${s.version}` : "—"}</td><td>{(s?.responses ?? 0).toLocaleString()}</td>
              <td style={{ textAlign: "right" }}><Link className="text-link" href={`/admin/events/${r.event.id}/survey`}>{s ? "แก้ไข" : "สร้าง"} →</Link></td></tr>); })}</tbody>
        </table></div></div>
      )}
    </>
  );
}
