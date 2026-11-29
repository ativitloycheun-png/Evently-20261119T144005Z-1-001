import Link from "next/link";
import { StatusBadge } from "@/components/ui";
import type { EventRow } from "@/db/schema";
import type { EffectiveStatus } from "@/domain/eventStatus";
import { coverGradient } from "@/lib/theme";
import { formatDateRange } from "@/lib/time";

type EventCardData = {
  event: EventRow;
  registrations: number;
  responses: number;
  status: EffectiveStatus;
};

export function EventCard({ r }: { r: EventCardData }) {
  const event = r.event;

  return (
    <article className="event-card">
      <div
        className="event-cover"
        style={{ background: coverGradient(event.themeConfig.color) }}
      >
        {event.logoUrl ? (
          <img
            src={event.logoUrl}
            alt={`โลโก้ ${event.name}`}
            style={{
              position: "relative",
              zIndex: 1,
              height: 40,
              borderRadius: 10,
              background: "#ffffff",
              padding: 4,
            }}
          />
        ) : (
          <span className="cover-emoji" aria-hidden="true">✦</span>
        )}
        <StatusBadge status={r.status} />
      </div>

      <div className="event-card-body">
        <h3 title={event.name}>{event.name}</h3>
        <p
          style={{
            display: "-webkit-box",
            WebkitLineClamp: 2,
            WebkitBoxOrient: "vertical",
            overflow: "hidden",
          }}
        >
          {event.description || "ยังไม่มีรายละเอียด"}
        </p>

        <div className="event-meta">
          <span>▣ {formatDateRange(event.startsAt, event.endsAt)}</span>
          <span>♙ {Number(r.registrations).toLocaleString()} คน</span>
        </div>

        <div className="event-card-foot">
          <span className="muted" style={{ fontSize: 10 }}>
            /{event.slug}
          </span>
          <Link className="text-link" href={`/admin/events/${event.id}`}>
            จัดการ Event ↗
          </Link>
        </div>
      </div>
    </article>
  );
}
