# Evently — Event & Survey Platform

ระบบจัดการกิจกรรมแบบครบวงจร ตั้งแต่สร้าง Event และกำหนดแบบฟอร์มลงทะเบียน ไปจนถึงเก็บคำตอบแบบสอบถาม ดูรายงาน และส่งออกข้อมูล

> **เทคโนโลยีหลัก:** Next.js 15 App Router · React 19 · TypeScript · PostgreSQL · Drizzle ORM

โปรเจกต์ต้นฉบับเป็น Next.js อยู่แล้ว งานปรับปรุงรอบนี้จึงคง App Router, API, ฐานข้อมูล และกติกาธุรกิจเดิมไว้ พร้อมจัดระเบียบหน้าจอ เพิ่มชั้น UI polish ตามหลัก UX/UI และเพิ่มคู่มือแบ่งงานสำหรับการนำเสนอ 5 คน

## 1. ความสามารถของระบบ

| ส่วน | URL | ความสามารถหลัก |
|---|---|---|
| เข้าสู่ระบบ | `/login` | เข้าสู่ระบบผู้ดูแล |
| ภาพรวม | `/admin` | สรุป Event, ผู้ลงทะเบียน และคำตอบแบบสอบถาม |
| จัดการ Event | `/admin/events` | สร้าง ค้นหา กรอง และเรียง Event |
| ตั้งค่า Event | `/admin/events/:id` | รายละเอียด ธีม สื่อ ฟอร์มลงทะเบียน QR/Kiosk และผู้ดูแล |
| จัดการแบบสอบถาม | `/admin/events/:id/survey` | สร้าง แก้ไข และเผยแพร่แบบสอบถาม |
| รายงาน | `/admin/reports` | ดูตัวชี้วัด สรุปคำตอบ และตารางผู้ลงทะเบียน |
| ผู้ดูแลระบบ | `/admin/users` | จัดการบัญชีและระดับสิทธิ์ |
| Kiosk สาธารณะ | `/e/:slug/kiosk` | แสดงข้อมูลงานและ QR Code |
| ลงทะเบียน | `/e/:slug/register` | ฟอร์มลงทะเบียนที่ผู้ดูแลปรับได้ |
| แบบสอบถามสาธารณะ | `/e/:slug/survey` | ส่งคำตอบแบบสอบถาม |

## 2. โครงสร้างโค้ด

```text
src/
├── app/                 # หน้า Next.js และ API Routes
│   ├── admin/           # หน้าสำหรับผู้ดูแล
│   ├── api/             # HTTP endpoints
│   ├── e/[slug]/        # Kiosk, ลงทะเบียน และแบบสอบถามสาธารณะ
│   ├── login/           # หน้าเข้าสู่ระบบ
│   ├── layout.tsx       # Root layout และ global providers
│   ├── prototype.css    # โครงสร้าง style ของหน้าจอเดิม
│   ├── extra.css        # Utilities และ styles เฉพาะส่วน
│   └── evently-design.css # Design system และ responsive overrides
├── components/          # UI components ที่ใช้ซ้ำ
├── db/                  # Database connection และ schema
├── domain/              # กติกาธุรกิจและ validation แบบ pure functions
├── lib/                 # Session, security, API helpers และ utilities
└── services/            # Business logic ที่เรียกฐานข้อมูล

drizzle/                 # SQL migrations
scripts/                 # คำสั่ง migrate และ seed
 tests/                  # Tests สำหรับสิทธิ์และ flow สำคัญ
```

### หลักการแยกความรับผิดชอบ

1. `app/` รับผิดชอบการแสดงหน้าและรับ HTTP request
2. `components/` รวม UI ที่นำกลับมาใช้ซ้ำได้
3. `domain/` เก็บกติกา เช่น สถานะ Event และการตรวจฟอร์ม
4. `services/` ทำงานกับข้อมูลและบังคับใช้กติกาธุรกิจ
5. `db/` กำหนด schema และเชื่อมต่อ PostgreSQL
6. `lib/` รวมส่วนกลาง เช่น session, security และ error handling

แนวทางนี้ช่วยให้ API Route ไม่ต้องเขียน SQL หรือกติกาทั้งหมดซ้ำในแต่ละหน้า และทำให้แบ่งงานพัฒนา/อธิบายได้เป็นส่วน ๆ

## 3. ระดับสิทธิ์

| บทบาท | ขอบเขต |
|---|---|
| Super Admin | จัดการได้ทุก Event และผู้ใช้ |
| Event Manager | จัดการ Event ที่ได้รับมอบหมาย รวมถึงฟอร์มและแบบสอบถาม |
| Report Viewer | ดูรายงานและส่งออกข้อมูลของ Event ที่ได้รับมอบหมาย แต่แก้ไข Event ไม่ได้ |

การตรวจสิทธิ์ไม่ได้พึ่งการซ่อนปุ่มใน UI อย่างเดียว จุดตรวจหลักอยู่ใน `src/services/permissions.ts` ผ่าน `requireRole()` และ `assertEventAccess()` แล้วให้ service เรียกตรวจซ้ำก่อนทำงานกับ Event

## 4. เตรียมเครื่องและเริ่มระบบ

### สิ่งที่ต้องมี

- Node.js 20 หรือใหม่กว่า
- PostgreSQL 14 หรือใหม่กว่า
- ฐานข้อมูลสำหรับใช้งานจริง และฐานข้อมูลแยกสำหรับทดสอบ

### ติดตั้งบน Windows (Command Prompt)

```bat
cd evently
npm install
copy .env.example .env
```

เปิดไฟล์ `.env` แล้วกรอกค่าการเชื่อมต่อ PostgreSQL จากนั้นสร้างฐานข้อมูลและเริ่มระบบ:

```bat
createdb evently
createdb evently_test
npm run db:migrate
npm run db:seed
npm run dev
```

เปิด `http://localhost:3000/login`

อีกทางเลือกคือใช้ `start-evently.bat` ซึ่งช่วยตรวจ Node.js, เตรียม dependency, migrate, seed และเปิดหน้าเข้าสู่ระบบให้ โดยต้องเปิด PostgreSQL ไว้ก่อน

### ตัวแปรแวดล้อม

คัดลอก `.env.example` เป็น `.env` แล้วตั้งค่าอย่างน้อย:

- `DATABASE_URL` — PostgreSQL หลัก
- `TEST_DATABASE_URL` — PostgreSQL แยกสำหรับทดสอบ
- `APP_URL` — URL หลักที่ใช้ประกอบ QR Code
- `SEED_ADMIN_EMAIL` และ `SEED_ADMIN_PASSWORD` — บัญชี Super Admin เริ่มต้น
- `UPLOAD_DIR` — ตำแหน่งเก็บรูปและแบนเนอร์
- `COOKIE_SECURE` — ตั้ง `true` เมื่อให้บริการผ่าน HTTPS

**ห้ามส่งไฟล์ `.env` หรือรหัสผ่านจริงขึ้น Git/แชร์ให้สมาชิก** ให้แชร์เฉพาะ `.env.example` แล้วให้แต่ละคนกรอกค่าของเครื่องตนเอง

## 5. คำสั่งที่ใช้บ่อย

```bash
npm run dev          # เปิด development server
npm run build        # build สำหรับ production
npm run start        # เปิด production server
npm run typecheck    # ตรวจ TypeScript
npm run db:migrate    # สร้าง/อัปเดตตารางจาก migration
npm run db:seed       # สร้าง Super Admin เริ่มต้น
npm run db:seed -- --demo # เพิ่มข้อมูลตัวอย่าง
npm test              # รันทดสอบอัตโนมัติ
```

> **คำเตือน:** `npm test` ใช้ `TEST_DATABASE_URL` และมีการล้างตารางในฐานข้อมูลทดสอบ ห้ามชี้ไปยังฐานข้อมูลจริงหรือฐานข้อมูลที่มีข้อมูลที่ต้องเก็บ

## 6. Flow สำคัญที่ควรอธิบายได้

### สร้าง Event

หน้า Admin → API `/api/events` → ตรวจ session/ข้อมูล → `services/events.ts` → Drizzle ORM → PostgreSQL

### ผู้เข้าร่วมลงทะเบียน

หน้า `/e/:slug/register` → API `/api/public/:slug/register` → ตรวจสถานะ/ฟิลด์/ข้อมูลซ้ำ → บันทึกลง `registrations`

### แบบสอบถาม

Admin สร้าง Draft → `saveSurveyDraft()` → เผยแพร่ด้วย `publishSurvey()` → สร้าง snapshot ของคำถามใน `survey_versions` → ผู้เข้าร่วมตอบโดยอ้างอิง version ที่เผยแพร่

### รายงาน

หน้า `/admin/reports` → `eventReport()` / `dashboardStats()` → สรุปข้อมูลจาก PostgreSQL → แสดงผลและส่งออก CSV/XLSX

## 7. ข้อจำกัดที่ควรรู้ก่อน Demo

- ไฟล์รูปถูกจัดเก็บบนดิสก์ผ่าน `Storage` interface ยังไม่มี driver สำหรับ S3/R2
- Rate limit เป็นแบบ in-memory ต่อ process หากใช้งานหลาย instance ควรย้ายไปใช้ Redis
- มี export CSV/XLSX แต่ยังไม่มี PDF export
- ยังไม่มี browser-based end-to-end test
- การสรุปผลแบบสอบถามทำในหน่วยความจำ เหมาะกับปริมาณคำตอบระดับหลักพันถึงหลักหมื่นตาม README ต้นฉบับ

## 8. แนวทาง UI/UX ที่ใช้

- ใช้ spacing scale ตาม 4/8 px เพื่อให้ระยะห่างสม่ำเสมอ
- กำหนดลำดับชั้นตัวอักษรและความสำคัญของปุ่มให้เห็นชัด
- ใช้สีสถานะอย่างมีความหมาย และเพิ่ม contrast ของข้อความหลัก/ข้อความรอง
- ใช้ component language เดียวกันกับปุ่ม ฟอร์ม การ์ด ตาราง และสถานะ
- ปรับ responsive layout สำหรับ Desktop, Tablet และ Mobile พร้อม label ในแถบนำทางมือถือ
- รองรับ keyboard focus, reduced motion, touch targets และ safe-area ของมือถือ
- แยก CSS polish ไว้ใน `src/app/ui-polish.css` เพื่อปรับหน้าตาโดยไม่แตะ API หรือ business logic

ดูรายละเอียดและ checklist ได้ที่ `docs/UI_DESIGN_REVIEW.md`

> หมายเหตุ: การปรับ UI นี้ยังไม่ใช่ผลรับรอง WCAG อย่างเป็นทางการ ต้องทดสอบ contrast ในทุกสถานะ, keyboard flow และ screen reader บน browser เป้าหมายอีกครั้ง

## 9. คู่มือสำหรับนำเสนอ

ดู `docs/TEAM_PRESENTATION_PLAN.md` สำหรับการแบ่งหัวข้อ 5 คน แผนเตรียมตัว 2 วัน ลำดับการ Demo และคำถามที่อาจารย์อาจถาม
