import type { EventRow } from "@/db/schema";

export type EffectiveStatus = "draft" | "scheduled" | "live" | "ended" | "archived";
export type WindowState = "not_open" | "open" | "closed" | "unavailable";

type TimeFields = Pick<EventRow, "status" | "startsAt" | "endsAt" | "registrationOpensAt" | "registrationClosesAt" | "surveyOpensAt" | "surveyClosesAt">;

/** Draft/Archived are stored; Scheduled/Live/Ended derive from the dates of a published event. */
export function effectiveStatus(e: Pick<EventRow, "status" | "startsAt" | "endsAt">, now = new Date()): EffectiveStatus {
  if (e.status === "draft") return "draft";
  if (e.status === "archived") return "archived";
  if (now < e.startsAt) return "scheduled";
  if (now > e.endsAt) return "ended";
  return "live";
}

function windowOf(opens: Date | null, closes: Date | null, now: Date): WindowState {
  if (opens && now < opens) return "not_open";
  if (closes && now > closes) return "closed";
  return "open";
}

/** Registration: needs a published event. Default open = as soon as published; default close = event end. */
export function registrationWindow(e: TimeFields, now = new Date()): WindowState {
  if (e.status !== "published") return "unavailable";
  return windowOf(e.registrationOpensAt, e.registrationClosesAt ?? e.endsAt, now);
}
/** Survey (event side): default open = event start; default close = never. The survey itself must also be published. */
export function surveyWindow(e: TimeFields, now = new Date()): WindowState {
  if (e.status !== "published") return "unavailable";
  return windowOf(e.surveyOpensAt ?? e.startsAt, e.surveyClosesAt, now);
}

export const STATUS_LABEL: Record<EffectiveStatus, string> = {
  draft: "ฉบับร่าง", scheduled: "กำลังจะเริ่ม", live: "กำลังใช้งาน", ended: "สิ้นสุดแล้ว", archived: "เก็บเข้าคลัง",
};
export const STATUS_CLASS: Record<EffectiveStatus, string> = {
  draft: "ended", scheduled: "scheduled", live: "live", ended: "ended", archived: "ended",
};
export const WINDOW_MESSAGE: Record<Exclude<WindowState, "open">, string> = {
  not_open: "ยังไม่เปิดให้ใช้งาน",
  closed: "ปิดรับแล้ว",
  unavailable: "ขณะนี้ยังไม่เปิดให้ใช้งาน",
};
