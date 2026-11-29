import Link from "next/link";
import { redirect } from "next/navigation";
import { getActor } from "@/lib/session";
import LoginForm from "./LoginForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "เข้าสู่ระบบ" };

export default async function LoginPage() {
  if (await getActor()) {
    redirect("/admin");
  }

  return (
    <main className="login-wrap">
      <div className="login-layout">
        <section className="login-aside" aria-label="เกี่ยวกับ Evently">
          <Link href="/login" className="brand brand-link">
            <span className="brand-mark" aria-hidden="true">
              ✦
            </span>
            <span>
              <span className="brand-name">
                event<span style={{ color: "#b9b3ff" }}>ly.</span>
              </span>
              <span className="brand-sub">EVENT &amp; SURVEY</span>
            </span>
          </Link>

          <div className="login-copy">
            <span className="login-kicker">EVENT OPERATIONS PLATFORM</span>
            <h1>
              จัดการทุก Event
              <br />
              ได้ครบในที่เดียว
            </h1>
            <p>
              ตั้งแต่สร้างกิจกรรม เปิดลงทะเบียน จัดการแบบสอบถาม ไปจนถึงติดตามผล
              และส่งออกรายงาน ด้วยพื้นที่ทำงานที่เชื่อมต่อกัน
            </p>
          </div>

          <div className="login-features" aria-label="ความสามารถของระบบ">
            <div className="login-feature">
              <span>01</span>
              <div>
                <strong>จัดการ Event อย่างเป็นระบบ</strong>
                <small>กำหนดเวลา รายละเอียด และผู้ดูแลได้ในหน้าเดียว</small>
              </div>
            </div>

            <div className="login-feature">
              <span>02</span>
              <div>
                <strong>ลงทะเบียนและเก็บความคิดเห็น</strong>
                <small>ใช้ฟอร์มและ QR Code เชื่อมต่อผู้เข้าร่วม</small>
              </div>
            </div>

            <div className="login-feature">
              <span>03</span>
              <div>
                <strong>ติดตามผลได้ทันที</strong>
                <small>ดูสถิติและส่งออกรายงานจากข้อมูลจริง</small>
              </div>
            </div>
          </div>
        </section>

        <section className="card login-card">
          <div className="eyebrow">WELCOME BACK</div>
          <h2>เข้าสู่ระบบ</h2>
          <p className="login-intro">ลงชื่อเข้าใช้พื้นที่จัดการ Event ของคุณ</p>
          <LoginForm />
          <p className="login-foot">
            ระบบสำหรับผู้ดูแล Evently · กรุณาใช้บัญชีที่ได้รับจาก Super Admin
          </p>
        </section>
      </div>
    </main>
  );
}
