/** All user-facing times are Asia/Bangkok (UTC+7, no DST). Storage is timestamptz (UTC). */
export const TZ = "Asia/Bangkok";
const OFFSET = "+07:00";

/** "YYYY-MM-DDTHH:mm" (datetime-local value, Bangkok wall time) -> Date */
export function fromBangkokInput(v: string): Date {
  const s = v.length === 16 ? `${v}:00` : v;
  return new Date(`${s}${OFFSET}`);
}
/** Date -> "YYYY-MM-DDTHH:mm" in Bangkok wall time, for <input type=datetime-local> */
export function toBangkokInput(d: Date | string | null | undefined): string {
  if (!d) return "";
  const p = parts(new Date(d));
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}
function parts(d: Date) {
  const f = new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
  });
  return Object.fromEntries(f.formatToParts(d).map((x) => [x.type, x.value])) as Record<string, string>;
}
export function formatDateTime(d: Date | string | null | undefined): string {
  if (!d) return "—";
  return new Intl.DateTimeFormat("th-TH", { timeZone: TZ, day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(d)) + " น.";
}
export function formatDate(d: Date | string | null | undefined): string {
  if (!d) return "—";
  return new Intl.DateTimeFormat("th-TH", { timeZone: TZ, day: "2-digit", month: "short", year: "numeric" }).format(new Date(d));
}
export function formatDateRange(a: Date | string, b: Date | string): string {
  const da = new Date(a), db = new Date(b);
  const same = parts(da).year + parts(da).month + parts(da).day === parts(db).year + parts(db).month + parts(db).day;
  return same ? formatDate(da) : `${formatDate(da)} – ${formatDate(db)}`;
}
/** ISO-like Bangkok timestamp for exports, e.g. "2026-10-09 14:20:05 (Asia/Bangkok)" */
export function exportTimestamp(d: Date | string): string {
  const x = new Date(d);
  const p = parts(x);
  const sec = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, second: "2-digit" }).format(x);
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}:${sec.padStart(2, "0")}`;
}
export function dayKey(d: Date | string): string {
  const p = parts(new Date(d));
  return `${p.year}-${p.month}-${p.day}`;
}
