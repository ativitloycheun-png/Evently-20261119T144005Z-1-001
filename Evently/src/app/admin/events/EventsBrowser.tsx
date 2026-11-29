"use client";

import { useState } from "react";
import { EventCard } from "@/components/EventCard";
import { Empty } from "@/components/ui";
import type { EventRow } from "@/db/schema";
import type { EffectiveStatus } from "@/domain/eventStatus";

type EventListItem = {
  event: EventRow;
  registrations: number;
  responses: number;
  status: EffectiveStatus;
};

type FilterKey = "all" | EffectiveStatus;
type SortKey = "date" | "name" | "regs";

const FILTERS: [FilterKey, string][] = [
  ["all", "ทั้งหมด"],
  ["live", "กำลังใช้งาน"],
  ["scheduled", "กำลังจะเริ่ม"],
  ["ended", "สิ้นสุดแล้ว"],
  ["draft", "ฉบับร่าง"],
  ["archived", "เก็บเข้าคลัง"],
];

export function EventsBrowser({
  rows,
  canCreate,
}: {
  rows: EventListItem[];
  canCreate: boolean;
}) {
  const [filter, setFilter] = useState<FilterKey>("all");
  const [sort, setSort] = useState<SortKey>("date");

  function countByStatus(status: EffectiveStatus) {
    return rows.filter((row) => row.status === status).length;
  }

  const visibleEvents = rows
    .filter((row) => (filter === "all" ? row.status !== "archived" : row.status === filter))
    .sort((first, second) => {
      if (sort === "name") {
        return first.event.name.localeCompare(second.event.name, "th");
      }

      if (sort === "regs") {
        return second.registrations - first.registrations;
      }

      return second.event.startsAt.getTime() - first.event.startsAt.getTime();
    });

  return (
    <>
      <section className="stats" aria-label="สรุปจำนวน Event">
        <div className="stat-card">
          <div className="stat-top">
            ทั้งหมด <span className="stat-icon purple" aria-hidden="true">▦</span>
          </div>
          <div className="stat-number">{rows.length}</div>
          <div className="stat-foot">Events ที่คุณเข้าถึงได้</div>
        </div>

        <div className="stat-card">
          <div className="stat-top">
            กำลังใช้งาน <span className="stat-icon green" aria-hidden="true">◉</span>
          </div>
          <div className="stat-number">{countByStatus("live")}</div>
          <div className="stat-foot">เปิดรับลงทะเบียน/คำตอบ</div>
        </div>

        <div className="stat-card">
          <div className="stat-top">
            กำลังจะเริ่ม <span className="stat-icon orange" aria-hidden="true">◷</span>
          </div>
          <div className="stat-number">{countByStatus("scheduled")}</div>
          <div className="stat-foot">เตรียมความพร้อมก่อนเริ่ม</div>
        </div>

        <div className="stat-card">
          <div className="stat-top">
            สิ้นสุดแล้ว <span className="stat-icon blue" aria-hidden="true">✓</span>
          </div>
          <div className="stat-number">{countByStatus("ended")}</div>
          <div className="stat-foot">ดูผลรายงานย้อนหลังได้</div>
        </div>
      </section>

      <section className="toolbar" aria-label="ตัวกรอง Event">
        <div className="filter-row" role="group" aria-label="กรองตามสถานะ">
          {FILTERS.map(([key, label]) => {
            const selected = filter === key;
            const count = key === "all" ? 0 : countByStatus(key);

            return (
              <button
                key={key}
                className={`filter-pill${selected ? " active" : ""}`}
                aria-pressed={selected}
                onClick={() => setFilter(key)}
                type="button"
              >
                {label}
                {count > 0 ? ` (${count})` : ""}
              </button>
            );
          })}
        </div>

        <label className="sr-only" htmlFor="event-sort">เรียงลำดับ Event</label>
        <select
          id="event-sort"
          className="period"
          value={sort}
          onChange={(event) => setSort(event.target.value as SortKey)}
          aria-label="เรียงลำดับ"
        >
          <option value="date">เรียงตามวันที่</option>
          <option value="name">ชื่อ Event ก-ฮ</option>
          <option value="regs">ผู้ลงทะเบียนมากที่สุด</option>
        </select>
      </section>

      {visibleEvents.length === 0 ? (
        <Empty>
          {rows.length === 0
            ? canCreate
              ? "ยังไม่มี Event — กด “สร้าง Event” เพื่อเริ่มต้น"
              : "คุณยังไม่ได้รับมอบหมายให้ดูแล Event ใด ติดต่อ Super Admin"
            : "ไม่พบ Event ในสถานะนี้"}
        </Empty>
      ) : (
        <section className="event-grid" aria-label="รายการ Event">
          {visibleEvents.map((row) => (
            <EventCard key={row.event.id} r={row} />
          ))}
        </section>
      )}
    </>
  );
}
