import { AdminSidebar, AdminTopbar } from "@/components/AdminChrome";
import CreateEventModal from "@/components/CreateEventModal";
import { getDb } from "@/db";
import { requireActor } from "@/lib/session";
import { canCreateEvents } from "@/services/permissions";
import { listEvents } from "@/services/events";

export const dynamic = "force-dynamic";
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const actor = await requireActor();
  const rows = await listEvents(getDb(), actor);
  const preview = rows.find((r) => r.event.status === "published");
  return (
    <div className="app">
      <AdminSidebar role={actor.role} name={actor.name} eventCount={rows.length} previewSlug={preview?.event.slug ?? null} />
      <main className="main">
        <AdminTopbar canCreate={canCreateEvents(actor)} />
        <div className="content">{children}</div>
      </main>
      {canCreateEvents(actor) && <CreateEventModal />}
    </div>
  );
}
