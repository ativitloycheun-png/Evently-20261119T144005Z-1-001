import Link from "next/link";
import {
  STATUS_CLASS,
  STATUS_LABEL,
  type EffectiveStatus,
} from "@/domain/eventStatus";

export function StatusBadge({ status }: { status: EffectiveStatus }) {
  return (
    <span className={`status ${STATUS_CLASS[status]}`}>
      {STATUS_LABEL[status]}
    </span>
  );
}

export function PageHead({
  tag,
  title,
  desc,
  actions,
}: {
  tag: string;
  title: React.ReactNode;
  desc?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <div className="page-head">
      <div>
        <div className="eyebrow">{tag}</div>
        <h1>{title}</h1>
        {desc && <p>{desc}</p>}
      </div>
      {actions && <div className="head-actions">{actions}</div>}
    </div>
  );
}

export function Empty({
  children,
  action,
}: {
  children: React.ReactNode;
  action?: { href: string; label: string };
}) {
  return (
    <div className="empty-note">
      {children}
      {action && (
        <div style={{ marginTop: 12 }}>
          <Link className="primary-btn" href={action.href}>
            {action.label}
          </Link>
        </div>
      )}
    </div>
  );
}

export function Alert({
  kind,
  children,
}: {
  kind: "error" | "success" | "info" | "warn";
  children: React.ReactNode;
}) {
  return (
    <div
      className={`alert ${kind}`}
      role={kind === "error" ? "alert" : "status"}
    >
      {children}
    </div>
  );
}
