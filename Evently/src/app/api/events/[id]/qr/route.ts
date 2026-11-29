import { z } from "zod";
import { authed } from "@/lib/api";
import { invalid } from "@/lib/errors";
import { getEvent } from "@/services/events";
import { eventUrls, qrPng, qrSvg } from "@/services/qr";

const q = z.object({ type: z.enum(["registration", "survey", "kiosk"]), format: z.enum(["svg", "png"]).default("svg"), download: z.enum(["1"]).optional() });
export const GET = authed<{ id: string }>(async ({ req, db, actor, params }) => {
  const ev = await getEvent(db, actor, params.id, "view");
  const parsed = q.safeParse(Object.fromEntries(req.nextUrl.searchParams));
  if (!parsed.success) throw invalid("พารามิเตอร์ไม่ถูกต้อง");
  const { type, format, download } = parsed.data;
  const urls = eventUrls(ev.slug, req.nextUrl.origin);
  const url = type === "registration" ? urls.register : type === "survey" ? urls.survey : urls.kiosk;
  const headers: Record<string, string> = { "Cache-Control": "private, max-age=60", "X-Content-Type-Options": "nosniff" };
  if (download) headers["Content-Disposition"] = `attachment; filename="${ev.slug}-${type}-qr.${format}"`;
  if (format === "png") return new Response(new Uint8Array(await qrPng(url)), { headers: { ...headers, "Content-Type": "image/png" } });
  return new Response(await qrSvg(url), { headers: { ...headers, "Content-Type": "image/svg+xml" } });
});
