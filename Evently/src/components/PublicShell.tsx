import type { EventRow } from "@/db/schema";
import { themeVars } from "@/lib/theme";

export function PublicShell({ event, children, kiosk }: { event: Pick<EventRow, "name" | "logoUrl" | "themeConfig">; children: React.ReactNode; kiosk?: boolean }) {
  return (
    <div className={`public-page${kiosk ? " kiosk-xl" : ""}`} style={themeVars(event.themeConfig.color) as React.CSSProperties}>
      <div className="portal-shell">
        <header className="portal-top"><div className="portal-brand">{event.logoUrl ? <img className="logo" src={event.logoUrl} alt="" /> : <div className="brand-mark">✦</div>}<span>{event.name}</span></div></header>
        {children}
      </div>
    </div>
  );
}
export function Notice({ title, children }: { title: string; children?: React.ReactNode }) {
  return <section className="form-card card" style={{ maxWidth: 520, margin: "40px auto" }}><div className="notice"><h1 style={{ fontSize: 20 }}>{title}</h1><p className="muted" style={{ fontSize: 13 }}>{children}</p></div></section>;
}
