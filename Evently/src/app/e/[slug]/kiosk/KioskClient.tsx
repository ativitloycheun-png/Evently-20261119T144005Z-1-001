"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

/** Fullscreen toggle + periodic refresh so windows opening/closing are reflected on an unattended screen. */
export function KioskTools() {
  const router = useRouter();
  const [full, setFull] = useState(false);
  useEffect(() => {
    const t = setInterval(() => router.refresh(), 60_000);
    const f = () => setFull(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", f);
    return () => { clearInterval(t); document.removeEventListener("fullscreenchange", f); };
  }, [router]);
  return (
    <div className="kiosk-tools no-print" style={{ justifyContent: "flex-end", margin: "0 0 12px" }}>
      <button className="secondary-btn" onClick={() => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.())}>{full ? "ออกจากเต็มจอ" : "⛶ เต็มจอ"}</button>
    </div>
  );
}

export function BannerRotator({ banners }: { banners: { url: string; alt: string }[] }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (banners.length < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setI((x) => (x + 1) % banners.length), 6000);
    return () => clearInterval(t);
  }, [banners.length]);
  const b = banners[i];
  return (
    <div className="banner-ad">
      <img src={b.url} alt={b.alt || "ภาพโฆษณา"} />
      {banners.length > 1 && <div className="banner-dots" aria-hidden>{banners.map((_, k) => <span key={k} className={k === i ? "on" : ""} />)}</div>}
    </div>
  );
}
