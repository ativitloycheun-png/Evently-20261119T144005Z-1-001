import Link from "next/link";
import { notFound } from "next/navigation";
import { Notice, PublicShell } from "@/components/PublicShell";
import { getDb } from "@/db";
import { getPublicEvent } from "@/services/public";
import { RegisterForm } from "./RegisterForm";

export const dynamic = "force-dynamic";
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const p = await getPublicEvent(getDb(), (await params).slug);
  return { title: p ? `ลงทะเบียน — ${p.event.name}` : "ไม่พบ Event" };
}
export default async function RegisterPage({ params }: { params: Promise<{ slug: string }> }) {
  const slug = (await params).slug;
  const pub = await getPublicEvent(getDb(), slug);
  if (!pub) notFound();
  const e = pub.event;
  return (
    <PublicShell event={e}>
      {pub.registration !== "open" ? (
        <Notice title={pub.registration === "not_open" ? "ยังไม่เปิดลงทะเบียน" : "ปิดรับลงทะเบียนแล้ว"}>
          {pub.registration === "not_open" ? "กรุณากลับมาใหม่เมื่อถึงเวลาเปิดลงทะเบียน" : "ขอบคุณที่ให้ความสนใจ Event นี้"} <br /><Link className="text-link" href={`/e/${slug}/kiosk`}>ดูรายละเอียดงาน</Link>
        </Notice>
      ) : (
        <section className="form-card card" style={{ maxWidth: 560, margin: "28px auto" }}>
          <h1 style={{ margin: "0 0 4px", fontSize: 22 }}>ลงทะเบียนเข้าร่วม</h1>
          <p className="muted" style={{ fontSize: 12, margin: "0 0 20px" }}>{e.name}</p>
          <RegisterForm slug={slug} privacyText={e.privacyText} surveyOpen={pub.survey === "open"}
            fields={pub.fields.map((f) => ({ key: f.key, label: f.label, type: f.type, options: f.options, config: f.config, required: f.required, enabled: f.enabled, sortOrder: f.sortOrder }))} />
        </section>
      )}
    </PublicShell>
  );
}
