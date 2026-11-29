import Link from "next/link";
import { notFound } from "next/navigation";
import { Notice, PublicShell } from "@/components/PublicShell";
import { getDb } from "@/db";
import { getPublicSurvey } from "@/services/public";
import { SurveyForm } from "./SurveyForm";

export const dynamic = "force-dynamic";
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const p = await getPublicSurvey(getDb(), (await params).slug);
  return { title: p ? `แบบสอบถาม — ${p.event.name}` : "ไม่พบ Event" };
}
export default async function SurveyPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ r?: string }> }) {
  const slug = (await params).slug, r = (await searchParams).r;
  const pub = await getPublicSurvey(getDb(), slug);
  if (!pub) notFound();
  const s = pub.surveyData;
  return (
    <PublicShell event={pub.event}>
      {!pub.surveyExists || !s ? <Notice title="แบบสอบถามยังไม่เปิด">ผู้จัดงานยังไม่ได้เผยแพร่แบบสอบถามสำหรับ Event นี้</Notice>
        : pub.survey === "not_open" ? <Notice title="แบบสอบถามยังไม่เปิด">กรุณากลับมาใหม่เมื่อถึงเวลาเปิด</Notice>
        : pub.survey !== "open" ? <Notice title="ปิดรับคำตอบแล้ว">ขอบคุณที่ให้ความสนใจ <br /><Link className="text-link" href={`/e/${slug}/kiosk`}>ดูรายละเอียดงาน</Link></Notice>
        : (
          <section className="form-card card" style={{ maxWidth: 640, margin: "28px auto" }}>
            <h1 style={{ margin: "0 0 4px", fontSize: 22 }}>{s.title}</h1>
            {s.description && <p className="muted" style={{ fontSize: 12, margin: "0 0 20px" }}>{s.description}</p>}
            <SurveyForm slug={slug} version={s.version} questions={s.questions} token={r && /^[0-9a-f-]{36}$/i.test(r) ? r : null} />
          </section>
        )}
    </PublicShell>
  );
}
