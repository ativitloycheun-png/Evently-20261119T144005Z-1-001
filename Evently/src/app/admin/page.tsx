import Link from "next/link";
import { OpenCreateButton } from "@/components/AdminChrome";
import { EventCard } from "@/components/EventCard";
import { Empty, PageHead, StatusBadge } from "@/components/ui";
import { getDb } from "@/db";
import { requireActor } from "@/lib/session";
import { coverGradient } from "@/lib/theme";
import { formatDateRange } from "@/lib/time";
import { canCreateEvents } from "@/services/permissions";
import { dashboardStats } from "@/services/reports";

export const metadata = { title: "ภาพรวม" };

const DAY_LABELS = ["อา.", "จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส."];

export default async function Dashboard() {
  const actor = await requireActor();
  const { totals, trend, recent } = await dashboardStats(getDb(), actor);

  const chartMax = Math.max(
    1,
    ...trend.flatMap((item) => [item.registrations, item.responses]),
  );

  const activeEvents = recent
    .filter((item) => item.status === "live" || item.status === "scheduled")
    .slice(0, 3);

  return (
    <>
      <PageHead
        tag="OVERVIEW"
        title={`สวัสดี ${actor.name.split(" ")[0]}`}
        desc="จัดการทุก Event และติดตามผลตอบรับได้จากที่เดียว"
      />

      {canCreateEvents(actor) && (
        <section className="welcome">
          <div>
            <h2>ทุก Event เริ่มต้นได้จากตรงนี้</h2>
            <p>
              สร้างประสบการณ์ที่ดีให้ผู้เข้าร่วม ตั้งค่าหน้าลงทะเบียน แบบสอบถาม
              และติดตามผลแบบเป็นระบบ
            </p>
            <OpenCreateButton>＋ สร้าง Event ใหม่</OpenCreateButton>
          </div>
          <div className="welcome-illustration" aria-hidden="true">✺</div>
        </section>
      )}

      <section className="stats" aria-label="สถิติภาพรวม">
        <div className="stat-card">
          <div className="stat-top">
            Events ทั้งหมด <span className="stat-icon purple" aria-hidden="true">▦</span>
          </div>
          <div className="stat-number">{totals.events.toLocaleString()}</div>
          <div className="stat-foot">ที่คุณเข้าถึงได้</div>
        </div>

        <div className="stat-card">
          <div className="stat-top">
            ผู้ลงทะเบียน <span className="stat-icon green" aria-hidden="true">♙</span>
          </div>
          <div className="stat-number">{totals.registrations.toLocaleString()}</div>
          <div className="stat-foot">รวมทุก Event</div>
        </div>

        <div className="stat-card">
          <div className="stat-top">
            คำตอบแบบสอบถาม <span className="stat-icon orange" aria-hidden="true">☷</span>
          </div>
          <div className="stat-number">{totals.responses.toLocaleString()}</div>
          <div className="stat-foot">รวมทุก Event</div>
        </div>

        <div className="stat-card">
          <div className="stat-top">
            Events ที่กำลังใช้งาน <span className="stat-icon blue" aria-hidden="true">◉</span>
          </div>
          <div className="stat-number">{totals.live}</div>
          <div className="stat-foot">
            {totals.live
              ? "มี Event ที่กำลังเปิดรับข้อมูล"
              : "ยังไม่มี Event ที่กำลังดำเนินอยู่"}
          </div>
        </div>
      </section>

      <section className="dashboard-grid">
        <div className="card">
          <div className="card-head">
            <div>
              <h3>ภาพรวมการมีส่วนร่วม</h3>
              <p>ผู้ลงทะเบียนและคำตอบแบบสอบถาม 7 วันล่าสุด (เวลาไทย)</p>
            </div>
          </div>

          <div className="chart-legend">
            <span>
              <i className="legend-dot" style={{ background: "#8175f2" }} />
              ลงทะเบียน
            </span>
            <span>
              <i className="legend-dot" style={{ background: "#c7c2ff" }} />
              ตอบแบบสอบถาม
            </span>
          </div>

          {trend.every((item) => !item.registrations && !item.responses) ? (
            <div style={{ marginTop: 14 }}>
              <Empty>ยังไม่มีข้อมูลใน 7 วันที่ผ่านมา</Empty>
            </div>
          ) : (
            <div
              className="bar-chart"
              role="img"
              aria-label="กราฟแท่งผู้ลงทะเบียนและคำตอบรายวัน"
            >
              {trend.map((item) => {
                const dayOfWeek = new Date(`${item.day}T12:00:00+07:00`).getDay();
                const registrationHeight = (item.registrations / chartMax) * 100;
                const responseHeight = (item.responses / chartMax) * 100;

                return (
                  <div className="bar-group" key={item.day}>
                    <div
                      className="bar a"
                      style={{ height: `${registrationHeight}%` }}
                      title={`ลงทะเบียน ${item.registrations}`}
                    />
                    <div
                      className="bar b"
                      style={{ height: `${responseHeight}%` }}
                      title={`ตอบ ${item.responses}`}
                    />
                    <span className="bar-label">{DAY_LABELS[dayOfWeek]}</span>
                  </div>
                );
              })}
            </div>
          )}

          <div className="chart-foot">
            <span>ข้อมูลจากฐานข้อมูลจริง</span>
            <Link className="text-link" href="/admin/reports">
              ดูรายงานทั้งหมด →
            </Link>
          </div>
        </div>

        <div className="card">
          <div className="card-head">
            <div>
              <h3>Event ที่กำลังดำเนินอยู่</h3>
              <p>กำลังใช้งานและกำลังจะเริ่ม</p>
            </div>
            <Link className="text-link" href="/admin/events">
              ดูทั้งหมด →
            </Link>
          </div>

          {activeEvents.length === 0 ? (
            <Empty>ยังไม่มี Event ที่เผยแพร่</Empty>
          ) : (
            <div className="event-list">
              {activeEvents.map((item) => (
                <Link
                  key={item.event.id}
                  href={`/admin/events/${item.event.id}`}
                  className="event-row"
                  style={{ textDecoration: "none" }}
                >
                  <div
                    className="event-thumb"
                    style={{
                      background: coverGradient(item.event.themeConfig.color),
                      color: "#ffffff",
                    }}
                    aria-hidden="true"
                  >
                    ✦
                  </div>
                  <div className="event-info">
                    <strong>{item.event.name}</strong>
                    <small>▣ &nbsp;{formatDateRange(item.event.startsAt, item.event.endsAt)}</small>
                  </div>
                  <StatusBadge status={item.status} />
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      {recent.length > 0 && (
        <>
          <div className="section-row">
            <div>
              <h2>Event ล่าสุด</h2>
              <p>Event ที่เริ่มล่าสุดของคุณ</p>
            </div>
            <Link className="text-link" href="/admin/events">
              ดู Event ทั้งหมด →
            </Link>
          </div>

          <section className="event-grid" aria-label="Event ล่าสุด">
            {recent.slice(0, 3).map((item) => (
              <EventCard key={item.event.id} r={item} />
            ))}
          </section>
        </>
      )}
    </>
  );
}
