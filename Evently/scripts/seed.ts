/* Seed: creates the initial Super Admin (always) and, with --demo, a few demo users/events/registrations.
 * All passwords come from SEED_ADMIN_PASSWORD — nothing secret lives in source. */
import "dotenv/config";
import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { createDb } from "../src/db";
import { users } from "../src/db/schema";
import { hashPassword } from "../src/lib/security";
import { createEvent, updateEvent } from "../src/services/events";
import { publishSurvey, saveSurveyDraft } from "../src/services/surveys";
import { submitRegistration, submitSurvey } from "../src/services/public";
import { setEventAdmins } from "../src/services/users";
import type { Actor } from "../src/services/permissions";

const url = process.env.DATABASE_URL;
const email = process.env.SEED_ADMIN_EMAIL, password = process.env.SEED_ADMIN_PASSWORD;
const demo = process.argv.includes("--demo");
if (!url) throw new Error("DATABASE_URL is not set");
if (!email || !password) throw new Error("Set SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD (see .env.example)");
if (password.length < 10) throw new Error("SEED_ADMIN_PASSWORD must be at least 10 characters");
if (demo && process.env.NODE_ENV === "production") throw new Error("Refusing to seed demo data in production");

const { db, pool } = createDb(url);
const DAY = 86400000;

async function upsertUser(name: string, mail: string, role: "super_admin" | "event_manager" | "report_viewer"): Promise<Actor> {
  const [ex] = await db.select().from(users).where(sql`lower(${users.email}) = ${mail.toLowerCase()}`).limit(1);
  const u = ex ?? (await db.insert(users).values({ name, email: mail.toLowerCase(), role, passwordHash: await hashPassword(password!) }).returning())[0];
  return { id: u.id, role: u.role, name: u.name, email: u.email };
}

async function main() {
  const admin = await upsertUser("Project Team", email!, "super_admin");
  console.log(`Super Admin ready: ${admin.email}`);
  if (!demo) return;
  const mgr = await upsertUser("Nattapon S.", "manager@example.com", "event_manager");
  const viewer = await upsertUser("Kanya W.", "viewer@example.com", "report_viewer");
  const now = Date.now();
  const mk = async (name: string, desc: string, startOff: number, endOff: number, color: string, preset: string, by: Actor, loc?: string) => {
    const ev = await createEvent(db, by, { name, description: desc, location: loc ?? "อาคารกิจกรรมนักศึกษา", startsAt: new Date(now + startOff * DAY), endsAt: new Date(now + endOff * DAY), themeColor: color, themePreset: preset });
    return updateEvent(db, by, ev.id, { status: "published" });
  };
  const live = await mk("Creative Expo 2026", "พื้นที่แสดงผลงานสร้างสรรค์และไอเดียใหม่จากนักศึกษา พบกับกิจกรรม เวิร์กช็อป และบูธจัดแสดง", -3, 3, "#6558e8", "violet", mgr);
  await mk("Digital Campus Forum", "พูดคุยเรื่องอนาคตดิจิทัลและนวัตกรรมในมหาวิทยาลัย", 19, 20, "#3f7fd6", "blue", mgr);
  const ended = await mk("Green University Day", "รวมพลังสร้างพื้นที่สีเขียวและมหาวิทยาลัยที่ยั่งยืน", -40, -38, "#2a9a7c", "green", admin);
  await setEventAdmins(db, admin, live.id, [mgr.id, viewer.id]);
  await setEventAdmins(db, admin, ended.id, [mgr.id]);

  const qs = [
    { id: randomUUID(), type: "rating" as const, title: "คุณประทับใจกับงานในภาพรวมมากน้อยเพียงใด?", description: "", required: true, options: [], config: { scaleMax: 5 } },
    { id: randomUUID(), type: "single_choice" as const, title: "คุณรู้จักงานนี้จากช่องทางใด?", description: "", required: true, options: ["Social media", "เพื่อนแนะนำ", "โปสเตอร์ประชาสัมพันธ์"], config: {} },
    { id: randomUUID(), type: "multiple_choice" as const, title: "กิจกรรมที่สนใจ", description: "เลือกได้หลายข้อ", required: false, options: ["นิทรรศการ", "เวิร์กช็อป", "เสวนา"], config: {} },
    { id: randomUUID(), type: "yes_no" as const, title: "คุณจะแนะนำงานนี้ให้เพื่อนหรือไม่?", description: "", required: false, options: [], config: {} },
    { id: randomUUID(), type: "long_text" as const, title: "อยากให้เราปรับปรุงอะไรในครั้งต่อไป?", description: "", required: false, options: [], config: {} },
  ];
  await saveSurveyDraft(db, mgr, live.id, { title: "แบบประเมินความพึงพอใจ", description: "ความคิดเห็นของคุณช่วยให้เราพัฒนากิจกรรมครั้งต่อไปให้ดียิ่งขึ้น ใช้เวลาประมาณ 2 นาที", questions: qs });
  await publishSurvey(db, mgr, live.id);
  const names = ["กานต์พิชชา ว.", "ณัฐพล ส.", "ปรียาภรณ์ น.", "ธนกฤต พ.", "สุกัญญา ท.", "วีรภัทร จ.", "อรอุมา ข.", "ภาณุวัฒน์ ล.", "ชนิกานต์ ม.", "พีรพัฒน์ ก."];
  const faculties = ["เทคโนโลยีสารสนเทศ", "บริหารธุรกิจ", "การสร้างเจ้าของธุรกิจ", "อื่น ๆ"], genders = ["หญิง", "ชาย", "ไม่ประสงค์ระบุ"];
  for (let i = 0; i < 40; i++) {
    const at = new Date(now - (i % 7) * DAY - i * 600000);
    const r = await submitRegistration(db, live.slug, { consent: true, data: { full_name: `${names[i % 10]}${i}`, email: `demo${i}@example.com`, age: 18 + (i % 12), faculty: faculties[i % 4], gender: genders[i % 3] } }, at);
    if (i % 3 !== 2) await submitSurvey(db, live.slug, { participantToken: r.participantToken, answers: { [qs[0].id]: 3 + (i % 3), [qs[1].id]: qs[1].options[i % 3], [qs[2].id]: qs[2].options.slice(0, 1 + (i % 3)), [qs[3].id]: i % 4 !== 0, ...(i % 5 === 0 ? { [qs[4].id]: "อยากให้มีที่จอดรถเพิ่มและป้ายบอกทางชัดเจนขึ้น" } : {}) } }, new Date(Math.max(at.getTime(), now - 3 * DAY + 3600000)));
  }
  console.log("Demo data created: 3 events, 40 registrations, survey responses, users manager@/viewer@example.com (password = SEED_ADMIN_PASSWORD)");
}
main().finally(() => pool.end());
