import { EventsBrowser } from "./EventsBrowser";
import { OpenCreateButton } from "@/components/AdminChrome";
import { PageHead } from "@/components/ui";
import { getDb } from "@/db";
import { effectiveStatus } from "@/domain/eventStatus";
import { requireActor } from "@/lib/session";
import { canCreateEvents } from "@/services/permissions";
import { listEvents } from "@/services/events";

export const metadata = { title: "จัดการ Events" };
export default async function EventsPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  const actor = await requireActor();
  const rows = (await listEvents(getDb(), actor, { q })).map((r) => ({ ...r, status: effectiveStatus(r.event) }));
  return (
    <>
      <PageHead tag="EVENT MANAGEMENT" title="จัดการ Events" desc="สร้าง ปรับแต่ง และควบคุม Event ทั้งหมดของคุณ" actions={canCreateEvents(actor) && <OpenCreateButton>＋ สร้าง Event</OpenCreateButton>} />
      {q && <p className="muted" style={{ fontSize: 12, margin: "-10px 0 16px" }}>ผลการค้นหา “{q}”</p>}
      <EventsBrowser rows={rows} canCreate={canCreateEvents(actor)} />
    </>
  );
}
