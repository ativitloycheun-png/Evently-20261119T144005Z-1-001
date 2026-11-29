"use client";
import { useRouter } from "next/navigation";
export function ReportPicker({ events, value }: { events: { id: string; name: string }[]; value: string }) {
  const r = useRouter();
  return <select className="period" aria-label="เลือก Event" value={value} onChange={(e) => r.push(`/admin/reports?event=${e.target.value}`)}>{events.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}</select>;
}
