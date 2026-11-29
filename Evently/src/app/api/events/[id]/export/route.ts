import { z } from "zod";
import { authed } from "@/lib/api";
import { invalid } from "@/lib/errors";
import { getEvent } from "@/services/events";
import { registrationsTable, surveyTable, tableToCsv, tableToXlsx } from "@/services/exports";
import { dayKey } from "@/lib/time";

const q = z.object({ dataset: z.enum(["registrations", "survey"]), format: z.enum(["csv", "xlsx"]).default("csv") });
export const GET = authed<{ id: string }>(async ({ req, db, actor, params }) => {
  const parsed = q.safeParse(Object.fromEntries(req.nextUrl.searchParams));
  if (!parsed.success) throw invalid("พารามิเตอร์ไม่ถูกต้อง");
  const { dataset, format } = parsed.data;
  const ev = await getEvent(db, actor, params.id, "report"); // authorise before building anything
  const table = dataset === "registrations" ? await registrationsTable(db, actor, ev.id) : await surveyTable(db, actor, ev.id);
  const name = `${ev.slug}-${dataset}-${dayKey(new Date()).replaceAll("-", "")}.${format}`;
  const headers = { "Content-Disposition": `attachment; filename="${name}"`, "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };
  if (format === "csv") return new Response(tableToCsv(table), { headers: { ...headers, "Content-Type": "text/csv; charset=utf-8" } });
  return new Response(new Uint8Array(await tableToXlsx(table)), { headers: { ...headers, "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" } });
});
