import { notFound } from "next/navigation";
import { PublicShell } from "@/components/PublicShell";
import { getDb } from "@/db";
import { WINDOW_MESSAGE } from "@/domain/eventStatus";
import { bannerGradient } from "@/lib/theme";
import { formatDateRange, formatDateTime } from "@/lib/time";
import { getPublicEvent } from "@/services/public";
import { eventUrls, qrSvg } from "@/services/qr";
import { KioskTools, BannerRotator } from "./KioskClient";

export const dynamic = "force-dynamic";
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const p = await getPublicEvent(getDb(), (await params).slug);
  return { title: p ? `${p.event.name} — Kiosk` : "ไม่พบ Event" };
}
export default async function Kiosk({ params }: { params: Promise<{ slug: string }> }) {
  const pub = await getPublicEvent(getDb(), (await params).slug);
  if (!pub) notFound();
  const { event: e } = pub;
  const urls = eventUrls(e.slug);
  const cards = [
    { title: "ลงทะเบียนเข้าร่วม", copy: "สแกนเพื่อกรอกข้อมูลและยืนยันการเข้าร่วม", url: urls.register, state: pub.registration },
    { title: "ตอบแบบสอบถาม", copy: "สแกนเพื่อแบ่งปันความคิดเห็นของคุณ", url: urls.survey, state: pub.surveyExists ? pub.survey : ("unavailable" as const) },
  ];
  const svgs = await Promise.all(cards.map((c) => qrSvg(c.url, "#19233c")));
  const ended = pub.status === "ended" || pub.status === "archived";
  return (
    <PublicShell event={e} kiosk>
      <KioskTools />
      <section className="kiosk-banner" style={{ background: bannerGradient(e.themeConfig.color) }}>
        <div>
          {e.logoUrl && <img className="logo-badge" src={e.logoUrl} alt="โลโก้ Event" />}
          <h1>{e.name}</h1>
          <div className="kiosk-meta"><span>▣ {formatDateRange(e.startsAt, e.endsAt)}</span>{e.location && <span>⌖ {e.location}</span>}</div>
          {e.description && <p>{e.description}</p>}
          {ended && <p style={{ fontWeight: 800 }}>{pub.status === "archived" ? "Event นี้ถูกเก็บเข้าคลังแล้ว" : `Event สิ้นสุดแล้ว (${formatDateTime(e.endsAt)})`}</p>}
        </div>
      </section>
      {e.bannerConfig.length > 0 && <div style={{ height: 20 }} />}
      {e.bannerConfig.length > 0 && <BannerRotator banners={e.bannerConfig} />}
      <div className="section-row"><div><h2>สแกนเพื่อเข้าร่วม</h2><p>ใช้กล้องมือถือสแกน QR Code ที่ต้องการ</p></div></div>
      <div className="qr-grid">
        {cards.map((c, i) => {
          const open = c.state === "open";
          return (
            <div className={`qr-card card${open ? "" : " disabled"}`} key={c.url}>
              <div className="qr-real" dangerouslySetInnerHTML={{ __html: svgs[i] }} role="img" aria-label={`QR ${c.title}`} />
              <div className="qr-copy"><h3>{c.title}</h3><p>{c.copy}</p>
                {open ? <span className="status live">เปิดอยู่</span> : <span className="status ended state">{WINDOW_MESSAGE[c.state as "not_open" | "closed" | "unavailable"]}</span>}</div>
            </div>
          );
        })}
      </div>
    </PublicShell>
  );
}
