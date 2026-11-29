# Evently — UI / UX Design Review

## เป้าหมายของรอบปรับปรุง

ทำให้หน้าจอ Admin, Event management, Form builder, Reports, Login และ Public portal มีภาษาภาพเดียวกัน อ่านง่ายขึ้น ลดช่องว่างที่ไม่จำเป็น และใช้งานได้บน desktop, tablet และ mobile โดยไม่เปลี่ยน API, schema, permissions หรือ business flow

## หลักการออกแบบที่นำมาใช้

| หลักการ | การนำมาใช้ใน Evently |
|---|---|
| Visual hierarchy | ชื่อหน้าชัดเจน, eyebrow เป็น metadata, คำอธิบายมีน้ำหนักรอง และ Primary action แยกจาก Secondary action |
| 4/8 px spacing system | ใช้ระยะหลัก 4, 8, 12, 16, 20, 24 และ 32 px ลดระยะที่ไม่สัมพันธ์กัน |
| Consistency | ปุ่ม, input, status, card, table, tabs และ form builder ใช้ความสูง/ขอบ/สี/น้ำหนักตัวอักษรที่สอดคล้องกัน |
| Gestalt — Proximity | จัดกลุ่ม label กับ input, KPI กับคำอธิบาย และ action ที่เกี่ยวข้องให้อยู่ใกล้กัน |
| Gestalt — Similarity | สถานะประเภทเดียวกันและปุ่มชนิดเดียวกันใช้รูปแบบเดียวกันทั่วระบบ |
| Contrast & readability | เพิ่มขนาดตัวอักษรในตาราง/ฟอร์ม/คำอธิบาย และเลือกสีข้อความรองให้เข้มขึ้น |
| Fitts's Law | ปุ่มหลักสูงอย่างน้อย 40 px; navigation บนมือถือมีพื้นที่กดสูงขึ้นและแยกจากขอบจอ |
| Responsive design | Desktop มี sidebar เต็ม, tablet ใช้ icon rail, mobile ใช้ bottom navigation พร้อม label |
| Accessibility | focus-visible, semantic navigation/labels ที่มีอยู่, reduced-motion, safe-area inset และสถานะ error ที่อ่านได้ |
| Progressive disclosure | รายละเอียดขั้นสูงยังอยู่ใน tabs/sections เดิม ไม่แสดงทุก controls พร้อมกันจนหน้าแน่น |

## โครงสร้างสไตล์

ลำดับการโหลด CSS ใน `src/app/layout.tsx`:

1. `prototype.css` — base layout และ style เดิม
2. `extra.css` — utility และ component styles ที่เพิ่มไว้
3. `evently-design.css` — Evently visual identity
4. `ui-polish.css` — final refinement layer ที่ override token และ component presentation

แยก polish layer ไว้ต่างหากเพื่อให้สมาชิกปรับสี, spacing, responsive และ typography ได้โดยไม่จำเป็นต้องแก้ API หรือ business logic

## หน้าจอที่ควรตรวจด้วยตนเอง

- `/login` — login panel, input focus, error state, loading state
- `/admin` — welcome panel, KPI cards, chart, active-event list และ recent-event cards
- `/admin/events` — filters, sort, empty state และ event cards
- `/admin/events/:id` — tab navigation, general settings, media, field builder, QR/Kiosk และ team assignment
- `/admin/events/:id/survey` — survey builder, preview, question controls และ sticky save area
- `/admin/reports` — KPI, chart, breakdown, questionnaire summary, table และ pagination
- `/admin/users` — user table, role selector, status action และ create-user form
- `/e/:slug/kiosk` — event banner, banner rotation และ QR panels
- `/e/:slug/register` และ `/e/:slug/survey` — field validation, consent, success/error states

## Responsive QA matrix

ทดสอบอย่างน้อยที่ viewport ต่อไปนี้:

| Viewport | สิ่งที่ต้องตรวจ |
|---|---|
| 1440 × 900 | sidebar + main content, dashboard 4 KPI, reports two-column |
| 1024 × 768 | collapsed icon rail, content width, form/table overflow |
| 768 × 1024 | tablet navigation, cards และ modal ไม่ล้น |
| 390 × 844 | bottom nav labels, 2-column KPI, single-column event cards, readable forms |
| 320 × 700 | navigation labels, action wrapping และไม่มี horizontal page overflow |

## ตรวจสอบเชิงเทคนิคในรอบนี้

- ตรวจ CSS syntax ของ `prototype.css`, `extra.css`, `evently-design.css` และ `ui-polish.css` ด้วย PostCSS parser — ผ่าน
- ตรวจ TSX syntax ของ `src/app/layout.tsx` และ `src/components/AdminChrome.tsx` — ผ่าน
- ไม่ได้รัน `next build` ใน sandbox รอบนี้ เพราะ ZIP ที่ให้มามี source และ lockfile แต่ไม่มี `node_modules`
- ยังไม่ได้ทำ browser screenshot/visual regression, keyboard-only test, screen reader test หรือ formal WCAG audit

## Checklist ก่อนนำเสนอ

- [ ] เปิดทุก route ด้วยข้อมูลจริงจากฐานข้อมูล
- [ ] ตรวจว่าปุ่มและ tabs ทุกตัวทำงานจริง ไม่ใช่เพียงแสดงหน้าตา
- [ ] ลองสร้าง Event, แก้ไข, เผยแพร่, ลงทะเบียน และส่งแบบสอบถามตาม flow ที่ระบบรองรับ
- [ ] ตรวจหน้า empty, loading, error และ success state
- [ ] ทดสอบ mobile 390px และจอเล็ก 320px โดยไม่มี horizontal overflow ของทั้งหน้า
- [ ] ใช้ Tab/Shift+Tab/Enter/Space เดินผ่าน controls ที่สำคัญ
- [ ] ตรวจสีข้อความและ focus ring ใน browser จริง โดยเฉพาะข้อความที่มาจาก inline styles หรือ component styles เดิม
- [ ] เก็บ screenshot เวอร์ชันสุดท้ายไว้ในสไลด์นำเสนอ
