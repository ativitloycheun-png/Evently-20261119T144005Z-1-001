# Evently — แผนแบ่งงานนำเสนอ 5 คน (เตรียม 2 วัน)

เอกสารนี้แบ่งหัวข้อตามโครงสร้างโค้ดที่มีอยู่จริง เพื่อให้แต่ละคนมีขอบเขตชัดเจน ไม่ต้องอธิบายไฟล์เดียวกันซ้ำ และเชื่อมการนำเสนอเป็นภาพรวมของระบบเดียวกัน

## ภาพรวมระบบที่ทุกคนต้องเข้าใจตรงกัน

Evently เป็นเว็บแอปจัดการ Event และ Survey มี 3 กลุ่มการใช้งาน:

1. **ผู้ดูแลระบบ:** เข้าสู่ระบบ สร้าง Event ตั้งค่าฟอร์มและแบบสอบถาม จัดการผู้ดูแล และดูรายงาน
2. **ผู้เข้าร่วม:** เปิดหน้าสาธารณะผ่านลิงก์/QR ลงทะเบียนและตอบแบบสอบถาม
3. **ระบบหลังบ้าน:** ตรวจสิทธิ์ ตรวจข้อมูล บันทึกฐานข้อมูล และรวมผลรายงาน

เทคโนโลยี: Next.js App Router, React, TypeScript, PostgreSQL และ Drizzle ORM

## แบ่งหัวข้อให้สมาชิก 5 คน

### คนที่ 1 — ภาพรวมระบบและ UI / Next.js

**หัวข้อที่พูด:** โครงสร้าง Next.js, การแบ่งหน้า, Layout, Component ที่ใช้ซ้ำ และ Design System

**ไฟล์หลัก**

- `src/app/layout.tsx` — Root layout, metadata และ Toast provider
- `src/app/admin/layout.tsx` — Layout ของหน้า Admin
- `src/app/admin/page.tsx` — Dashboard
- `src/components/AdminChrome.tsx` — Sidebar, Topbar และปุ่มสร้าง Event
- `src/components/ui.tsx` — PageHead, StatusBadge, Alert, Empty
- `src/app/evently-design.css` — Design tokens, card, navigation และ responsive layout

**ลำดับ Demo:** Login → Dashboard → เมนู Sidebar → หน้า Events → แสดงว่า UI ใช้ Component และ Layout ร่วมกัน

**ประโยคสรุป:** “เราใช้ Next.js App Router แยกแต่ละหน้าไว้ใน `src/app` และใช้ Component กลางเพื่อให้หน้าตาและพฤติกรรมสม่ำเสมอทั้งระบบ”

### คนที่ 2 — จัดการ Event และฟอร์มลงทะเบียน

**หัวข้อที่พูด:** สร้าง/แก้ไข Event, สถานะ Event, กำหนดฟิลด์ลงทะเบียน และกำหนดผู้ดูแล Event

**ไฟล์หลัก**

- `src/app/admin/events/page.tsx` — หน้าแสดง Event
- `src/app/admin/events/EventsBrowser.tsx` — ค้นหา/กรอง/เรียงรายการ
- `src/app/admin/events/[id]/page.tsx` — หน้าตั้งค่า Event
- `src/app/admin/events/[id]/forms.tsx` — ฟอร์มตั้งค่า Event และฟิลด์ลงทะเบียน
- `src/components/CreateEventModal.tsx` — หน้าต่างสร้าง Event
- `src/services/events.ts` — `createEvent()`, `updateEvent()`, `listEvents()` และการทำงานเกี่ยวกับ Event
- `src/domain/eventStatus.ts` — `effectiveStatus()` และกติกาช่วงเวลา
- `src/domain/registrationFields.ts` — กติกาฟิลด์ลงทะเบียน

**ลำดับ Demo:** สร้าง Event → เปิดหน้าจัดการ → ปรับรายละเอียด/ฟิลด์ → อธิบายสถานะ Draft/Published/Archived

**ประโยคสรุป:** “หน้า UI รับค่าจากผู้ดูแล ส่วนกติกาการสร้างและแก้ไข Event ถูกแยกไปไว้ใน service และ domain เพื่อให้ตรวจสอบและนำกลับมาใช้ได้”

### คนที่ 3 — หน้าผู้เข้าร่วม, QR Code และ Kiosk

**หัวข้อที่พูด:** หน้าสาธารณะของ Event, ลงทะเบียน, ตอบแบบสอบถาม และการใช้ QR Code

**ไฟล์หลัก**

- `src/app/e/[slug]/kiosk/page.tsx` — หน้า Kiosk แสดง Event และ QR
- `src/app/e/[slug]/kiosk/KioskClient.tsx` — ส่วนโต้ตอบของ Kiosk
- `src/app/e/[slug]/register/page.tsx` และ `RegisterForm.tsx` — หน้าลงทะเบียน
- `src/app/e/[slug]/survey/page.tsx` และ `SurveyForm.tsx` — หน้าตอบแบบสอบถาม
- `src/components/PublicShell.tsx` — Layout ของหน้า Public
- `src/app/api/public/[slug]/register/route.ts` — API ลงทะเบียน
- `src/app/api/public/[slug]/survey/route.ts` — API ส่งคำตอบ
- `src/services/public.ts` และ `src/services/qr.ts` — ข้อมูล Event สาธารณะและ QR URL/ภาพ

**ลำดับ Demo:** เปิด Kiosk → สแกน/เปิด URL ลงทะเบียน → ส่งข้อมูลตัวอย่าง → เปิดแบบสอบถาม → อธิบายการเชื่อมโยงด้วย slug และ QR

**ประโยคสรุป:** “ผู้เข้าร่วมไม่ต้องเข้าหน้า Admin แต่เข้า URL สาธารณะของ Event ซึ่งใช้ slug เพื่อดึงข้อมูลและตรวจว่าเปิดให้ลงทะเบียนหรือตอบแบบสอบถามหรือไม่”

### คนที่ 4 — Login, API, Session และ Permission

**หัวข้อที่พูด:** การเข้าสู่ระบบ, Session, API Route, การตรวจสิทธิ์ และความปลอดภัย

**ไฟล์หลัก**

- `src/app/login/page.tsx` และ `LoginForm.tsx` — หน้าเข้าสู่ระบบ
- `src/app/api/auth/login/route.ts` และ `logout/route.ts` — API Login/Logout
- `src/app/api/events/` และ `src/app/api/users/` — API สำหรับข้อมูลหลังบ้าน
- `src/app/admin/users/UsersManager.tsx` — หน้าจัดการบัญชี บทบาท และสถานะผู้ใช้
- `src/services/users.ts` — การสร้าง/แก้ไขบัญชีผู้ใช้
- `src/services/auth.ts` — `login()`, `actorFromToken()` และการจัดการ session
- `src/services/permissions.ts` — `requireRole()` และ `assertEventAccess()`
- `src/lib/session.ts` — อ่าน actor จาก session
- `src/lib/security.ts` — hash/verify password, token และ security helpers
- `src/lib/schemas.ts` — Zod schemas สำหรับตรวจข้อมูลขาเข้า

**ลำดับ Demo:** Login → เข้าหน้า Admin → อธิบายบทบาท Super Admin / Event Manager / Report Viewer → แสดงจุดตรวจ permission ใน service

**ประโยคสรุป:** “เราไม่ได้ป้องกันด้วยการซ่อนเมนูที่หน้าเว็บอย่างเดียว แต่ตรวจ session และสิทธิ์ที่ฝั่ง server ก่อนให้ทำรายการสำคัญ”

### คนที่ 5 — Database, Survey, Dashboard Report และ Testing

**หัวข้อที่พูด:** โครงสร้างฐานข้อมูล, ความสัมพันธ์ของข้อมูล, Survey versioning, รายงาน และการทดสอบ

**ไฟล์หลัก**

- `src/db/schema.ts` — ตารางและความสัมพันธ์
- `src/db/index.ts` — สร้าง connection และ Drizzle client
- `drizzle/` — SQL migrations
- `src/app/admin/events/[id]/survey/SurveyBuilder.tsx` — หน้าสร้างแบบสอบถาม
- `src/services/surveys.ts` — `saveSurveyDraft()`, `publishSurvey()` และการบันทึกคำตอบ
- `src/services/reports.ts` — `dashboardStats()` และ `eventReport()`
- `src/services/exports.ts` — ส่งออก CSV/XLSX
- `tests/` — ทดสอบ permission, public flow, uploads และ validation

**ลำดับ Demo:** เปิดรายงาน → อธิบายตัวเลข/ตาราง → อธิบายตารางหลักใน schema → อธิบายการ publish Survey เป็น version → ปิดท้ายด้วย test ที่มี

**ประโยคสรุป:** “ข้อมูลถูกเก็บใน PostgreSQL ผ่าน Drizzle ORM และตอน Publish แบบสอบถามจะสร้าง snapshot เพื่อให้คำตอบเดิมยังอ้างอิงคำถามเวอร์ชันที่ผู้เข้าร่วมเห็นจริง”

## แผนเตรียมตัว 2 วัน

### วันที่ 1 — เข้าใจระบบและเตรียมเนื้อหา

| เวลา | งาน | ผลลัพธ์ที่ต้องได้ |
|---|---|---|
| 09:00–10:00 | ทุกคนติดตั้งโปรเจกต์และเปิดระบบได้ | ทุกคนเข้า `/login` และเข้าหน้า Admin ได้ |
| 10:00–11:00 | คนที่ 5 ตรวจ DB / seed และเตรียมข้อมูล Demo | มี Event ตัวอย่างและข้อมูลให้แสดง |
| 11:00–12:00 | แต่ละคนอ่านไฟล์ในหัวข้อของตัวเอง | สรุปว่าแต่ละหน้าเรียก API/service/function อะไร |
| 13:00–14:30 | ไล่ Demo ตั้งแต่ Login ถึง Report ร่วมกัน | ทุกคนเข้าใจ flow ตั้งแต่ต้นจนจบ |
| 14:30–15:30 | แต่ละคนทำสไลด์ของตัวเอง | คนละ 2–3 สไลด์ เนื้อหาไม่ซ้ำกัน |
| 15:30–16:30 | ซ้อมอธิบายรอบแรก | คนละ 2–3 นาที พร้อมเปิดไฟล์จริงประกอบ |
| 16:30–17:00 | รวมคำถามและแก้จุดที่ยังตอบไม่ได้ | FAQ กลางของทีม |

### วันที่ 2 — ทดสอบและซ้อมนำเสนอ

| เวลา | งาน | ผลลัพธ์ที่ต้องได้ |
|---|---|---|
| 09:00–10:00 | ทดสอบ flow หลักแบบ end-to-end | Login → Create Event → Register → Survey → Report |
| 10:00–11:00 | ทดสอบสิทธิ์แต่ละบทบาท | ยืนยันว่าผู้ไม่มีสิทธิ์ทำรายการไม่ได้ |
| 11:00–12:00 | ตรวจข้อมูล/หน้า UI/ลิงก์/QR และข้อมูล Demo | ไม่มีหน้าเปล่า ปุ่มหลัก และ QR เปิดได้ |
| 13:00–14:00 | ซ้อมนำเสนอเต็มรอบพร้อมจับเวลา | ลำดับพูดต่อเนื่อง ไม่เกินเวลาที่กำหนด |
| 14:00–15:00 | ให้สมาชิกคนอื่นถามข้ามหัวข้อ | แต่ละคนอธิบายภาพรวมและการเชื่อมต่อได้ |
| 15:00–16:00 | เตรียมแผนสำรอง | ภาพหน้าจอ/ข้อมูลตัวอย่าง/วิดีโอสำรอง หาก DB หรืออินเทอร์เน็ตมีปัญหา |
| 16:00–16:30 | ตรวจรอบสุดท้าย | ใช้ commit/ไฟล์ชุดเดียวกัน และรู้ว่าใครเป็นคน Demo แต่ละช่วง |

## ลำดับนำเสนอรวม (แนะนำ 12–15 นาที)

1. คนที่ 1 (2 นาที): ปัญหา/เป้าหมายของระบบและโครงสร้าง Next.js
2. คนที่ 2 (2.5 นาที): การสร้าง Event และกำหนดฟอร์มลงทะเบียน
3. คนที่ 3 (2.5 นาที): หน้า Kiosk, QR และประสบการณ์ผู้เข้าร่วม
4. คนที่ 4 (2.5 นาที): Login, API, Session และ Permission
5. คนที่ 5 (2.5 นาที): Database, Survey version, Report และ Testing
6. ทุกคน (1–2 นาที): สรุปผลและตอบคำถาม

## คำถามที่ควรเตรียมตอบ

**ถาม: ทำไมเลือก Next.js?**

ตอบ: ใช้ App Router รวมหน้าเว็บและ API Routes ไว้ในโปรเจกต์เดียว จัด route ตามโฟลเดอร์ และแยก Server/Client Components ตามลักษณะงานได้

**ถาม: ทำไมต้องแยก `services/` ออกจาก `app/api/`?**

ตอบ: API Route ดูแล request/response ส่วน service ดูแล business logic และการเข้าถึงข้อมูล ทำให้ใช้ logic เดิมซ้ำได้และทดสอบได้ง่ายขึ้น

**ถาม: ถ้าผู้ใช้แก้ URL ไป Event ที่ไม่ได้รับมอบหมาย ระบบป้องกันอย่างไร?**

ตอบ: ตรวจจาก session และ `assertEventAccess()` ที่ฝั่ง server ใน service ไม่ได้พึ่งการซ่อนเมนูที่หน้า UI

**ถาม: Event Manager กับ Report Viewer ต่างกันอย่างไร?**

ตอบ: Event Manager จัดการ Event ที่ได้รับมอบหมายได้ ส่วน Report Viewer ดูรายงาน/ส่งออกได้แต่ไม่มีสิทธิ์แก้ไข Event

**ถาม: ทำไมต้องมี `survey_versions`?**

ตอบ: ตอน Publish จะเก็บ snapshot ของคำถามไว้ คำตอบจึงอ้างอิงชุดคำถามที่ผู้เข้าร่วมเห็น ณ เวลาที่ตอบ แม้ภายหลังผู้ดูแลจะแก้ Draft

**ถาม: ระบบป้องกันการลงทะเบียนซ้ำอย่างไร?**

ตอบ: มีการตรวจใน service และมี unique index ระดับฐานข้อมูลสำหรับ Event + email ที่ normalize แล้ว เพื่อป้องกันกรณีคำขอเข้ามาพร้อมกัน

**ถาม: ข้อมูลไปอยู่ที่ไหน?**

ตอบ: PostgreSQL เป็นฐานข้อมูลหลัก ใช้ Drizzle ORM ติดต่อฐานข้อมูล และ migration ในโฟลเดอร์ `drizzle/` จัดการการสร้าง/ปรับ schema

**ถาม: รายงาน Export ได้แบบใด?**

ตอบ: ปัจจุบันรองรับ CSV และ XLSX โดยมีการจัดการค่าข้อมูลก่อนส่งออก

**ถาม: ถ้าระบบจริงมีข้อมูลเยอะขึ้นจะปรับอะไร?**

ตอบ: พิจารณาย้าย rate limit จาก in-memory ไป Redis, ย้ายไฟล์ไป object storage และย้ายการรวมผล Survey ขนาดใหญ่ไปประมวลผลใน SQL

## Checklist ก่อนขึ้น Demo

- [ ] ทุกคนเปิดโปรเจกต์จากโฟลเดอร์/branch เวอร์ชันเดียวกัน
- [ ] PostgreSQL เปิดอยู่และ `DATABASE_URL` ถูกต้อง
- [ ] มีบัญชี Super Admin สำหรับ Demo
- [ ] มี Event ตัวอย่างที่เผยแพร่แล้ว
- [ ] QR Code เปิด URL ที่ถูกต้อง
- [ ] ทดสอบลงทะเบียนและแบบสอบถามได้
- [ ] รายงานแสดงข้อมูลจากฐานข้อมูลจริง
- [ ] ทดสอบบทบาทอย่างน้อย 2 ระดับ
- [ ] ไม่เปิดเผย `.env`, password หรือข้อมูลส่วนตัวในสไลด์/หน้าจอ
- [ ] เตรียมภาพหน้าจอสำรองกรณีระบบ Demo มีปัญหา
