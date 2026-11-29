"use client";
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="login-wrap"><div className="card login-card" style={{ padding: 28, textAlign: "center" }}>
      <h1 style={{ fontSize: 18 }}>เกิดข้อผิดพลาด</h1>
      <p className="muted" style={{ fontSize: 12 }}>ระบบโหลดหน้านี้ไม่สำเร็จ ลองใหม่อีกครั้ง หากยังไม่หายให้แจ้งผู้ดูแลระบบ{error.digest ? ` (รหัส ${error.digest})` : ""}</p>
      <button className="primary-btn" onClick={reset}>ลองใหม่</button>
    </div></div>
  );
}
