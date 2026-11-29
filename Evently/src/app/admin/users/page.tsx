import { redirect } from "next/navigation";
import { PageHead } from "@/components/ui";
import { getDb } from "@/db";
import { requireActor } from "@/lib/session";
import { formatDateTime } from "@/lib/time";
import { listAuditLogs } from "@/services/audit";
import { listUsers } from "@/services/users";
import { UsersManager } from "./UsersManager";

export const metadata = { title: "ผู้ดูแลระบบ" };
export const dynamic = "force-dynamic";
export default async function UsersPage() {
  const actor = await requireActor();
  if (actor.role !== "super_admin") redirect("/admin");
  const db = getDb();
  const [users, logs] = await Promise.all([listUsers(db, actor), listAuditLogs(db, actor, 25)]);
  return (
    <>
      <PageHead tag="ACCESS CONTROL" title="ผู้ดูแลระบบ" desc="จัดการบัญชีและบทบาท — การมอบหมายราย Event ทำได้ที่แท็บ “ผู้ดูแล” ของแต่ละ Event" />
      <UsersManager me={actor.id} users={users.map((u) => ({ ...u, createdAt: u.createdAt.toISOString() }))} />
      <div className="card mt-m"><div className="card-head"><div><h3>บันทึกกิจกรรมล่าสุด (Audit log)</h3><p>25 รายการล่าสุด · เวลาไทย</p></div></div>
        {logs.length === 0 ? <div className="empty-note">ยังไม่มีกิจกรรม</div> : <div className="table-wrap"><table className="data-table"><thead><tr><th>เวลา</th><th>ผู้ทำรายการ</th><th>การกระทำ</th></tr></thead><tbody>{logs.map((l) => <tr key={l.id}><td>{formatDateTime(l.createdAt)}</td><td>{l.userName ?? "—"}</td><td><code style={{ fontSize: 11 }}>{l.action}</code></td></tr>)}</tbody></table></div>}</div>
    </>
  );
}
