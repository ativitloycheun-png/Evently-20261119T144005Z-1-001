import Link from "next/link";
export default function NotFound() {
  return (
    <div className="login-wrap"><div className="card login-card" style={{ padding: 28, textAlign: "center" }}>
      <h1 style={{ fontSize: 18 }}>ไม่พบหน้าที่ต้องการ</h1>
      <p className="muted" style={{ fontSize: 12 }}>ลิงก์อาจไม่ถูกต้อง หรือ Event นี้ยังไม่เปิดให้ใช้งาน</p>
      <Link className="primary-btn" href="/">กลับหน้าหลัก</Link>
    </div></div>
  );
}
