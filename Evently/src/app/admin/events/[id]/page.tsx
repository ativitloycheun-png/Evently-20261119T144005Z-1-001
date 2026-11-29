import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHead, StatusBadge, Alert } from "@/components/ui";
import { getDb } from "@/db";
import { effectiveStatus, registrationWindow, surveyWindow } from "@/domain/eventStatus";
import { requireActor } from "@/lib/session";
import { AppError } from "@/lib/errors";
import { getEvent } from "@/services/events";
import { getFields } from "@/services/fields";
import { eventUrls, qrSvg } from "@/services/qr";
import { listUsers } from "@/services/users";
import { listEventAssignments } from "@/services/users";
import { StatusControl, GeneralForm, ThemeMediaForm, FieldsBuilder, TeamForm, CopyButton, PrintButton } from "./forms";

export const dynamic = "force-dynamic";
const TABS = [["general", "ข้อมูลทั่วไป"], ["theme", "Theme & สื่อ"], ["fields", "ฟอร์มลงทะเบียน"], ["qr", "QR & Kiosk"], ["team", "ผู้ดูแล"]] as const;
const WIN = { open: "เปิดอยู่", not_open: "ยังไม่เปิด", closed: "ปิดแล้ว", unavailable: "ยังไม่เผยแพร่" } as const;

export default async function EventPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string }> }) {
  const { id } = await params;
  const tab = (await searchParams).tab ?? "general";
  const actor = await requireActor();
  const db = getDb();
  const ev = await getEvent(db, actor, id).catch((e) => { if (e instanceof AppError && e.status === 404) notFound(); throw e; });
  const canManage = actor.role === "super_admin" || actor.role === "event_manager";
  const isSuper = actor.role === "super_admin";
  const status = effectiveStatus(ev);
  const tabs = TABS.filter(([k]) => k !== "team" || isSuper);
  const base = `/admin/events/${id}`;

  return (
    <>
      <PageHead tag="EVENT" title={<>{ev.name} <StatusBadge status={status} /></>} desc={`/${ev.slug}`}
        actions={<>
          <Link className="secondary-btn" href={`/admin/reports?event=${id}`}>รายงาน</Link>
          {canManage && <Link className="secondary-btn" href={`${base}/survey`}>แบบสอบถาม</Link>}
          {ev.status === "published" && <a className="secondary-btn" href={`/e/${ev.slug}/kiosk`} target="_blank" rel="noreferrer">เปิด Kiosk ↗</a>}
          {canManage && <StatusControl id={id} status={ev.status} />}
        </>} />
      {!canManage && <div className="mb-m"><Alert kind="info">คุณมีสิทธิ์ดูอย่างเดียว (Report Viewer) — การแก้ไขต้องใช้บัญชี Event Manager หรือ Super Admin</Alert></div>}
      <nav className="tabs" aria-label="ส่วนของ Event">{tabs.map(([k, l]) => <Link key={k} className={`tab${tab === k ? " active" : ""}`} href={`${base}?tab=${k}`} aria-current={tab === k ? "page" : undefined}>{l}</Link>)}</nav>

      {tab === "general" && <GeneralForm event={JSON.parse(JSON.stringify(ev))} readOnly={!canManage} />}
      {tab === "theme" && <ThemeMediaForm event={JSON.parse(JSON.stringify(ev))} readOnly={!canManage} />}
      {tab === "fields" && <FieldsBuilder eventId={id} initial={(await getFields(db, actor, id)).map((f) => ({ key: f.key, label: f.label, type: f.type, options: f.options, config: f.config, required: f.required, enabled: f.enabled, sortOrder: f.sortOrder }))} readOnly={!canManage} theme={ev.themeConfig.color} privacyText={ev.privacyText} />}
      {tab === "qr" && await (async () => {
        const urls = eventUrls(ev.slug);
        const rw = registrationWindow(ev), sw = surveyWindow(ev);
        const items = [
          { type: "registration", title: "QR ลงทะเบียน", url: urls.register, state: WIN[rw], note: "ผู้เข้าร่วมสแกนเพื่อกรอกฟอร์มลงทะเบียน" },
          { type: "survey", title: "QR แบบสอบถาม", url: urls.survey, state: WIN[sw], note: "ผู้เข้าร่วมสแกนเพื่อตอบแบบสอบถาม" },
        ];
        const svgs = await Promise.all(items.map((i) => qrSvg(i.url)));
        return (
          <>
            {ev.status !== "published" && <div className="mb-m"><Alert kind="warn">Event นี้ยังไม่ได้เผยแพร่ ผู้เข้าร่วมจะเปิดลิงก์เหล่านี้ไม่ได้จนกว่าจะเผยแพร่ ({ev.status === "draft" ? "ฉบับร่าง" : "เก็บเข้าคลัง"})</Alert></div>}
            <div className="qr-grid">
              {items.map((it, i) => (
                <div className="card" key={it.type}>
                  <div className="card-head"><div><h3>{it.title}</h3><p>{it.note}</p></div><span className="status ended">{it.state}</span></div>
                  <div className="row" style={{ alignItems: "flex-start" }}>
                    <div className="qr-real print-qr" dangerouslySetInnerHTML={{ __html: svgs[i] }} role="img" aria-label={`${it.title}: ${it.url}`} />
                    <div className="grow" style={{ minWidth: 180 }}>
                      <div className="url-box">{it.url}</div>
                      <div className="row no-print"><CopyButton text={it.url} />
                        <a className="secondary-btn" href={`/api/events/${id}/qr?type=${it.type}&format=svg&download=1`}>ดาวน์โหลด SVG</a>
                        <a className="secondary-btn" href={`/api/events/${id}/qr?type=${it.type}&format=png&download=1`}>ดาวน์โหลด PNG</a></div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <div className="card no-print mt-m"><div className="card-head"><div><h3>Kiosk (หน้าจอประชาสัมพันธ์)</h3><p>เปิดเต็มจอบนจอแสดงผลหน้างาน แสดงรายละเอียด ภาพโฆษณา และ QR ทั้งสองแบบ</p></div></div>
              <div className="url-box">{urls.kiosk}</div><div className="row"><a className="primary-btn" href={urls.kiosk} target="_blank" rel="noreferrer">เปิด Kiosk ↗</a><CopyButton text={urls.kiosk} /><PrintButton /></div></div>
          </>
        );
      })()}
      {tab === "team" && isSuper && await (async () => {
        const users = (await listUsers(db, actor)).filter((u) => u.role !== "super_admin" && u.status === "active");
        const assigned = (await listEventAssignments(db, actor, id)).map((a) => a.userId);
        return <TeamForm eventId={id} users={users.map((u) => ({ id: u.id, name: u.name, email: u.email, role: u.role }))} assigned={assigned} />;
      })()}
    </>
  );
}
