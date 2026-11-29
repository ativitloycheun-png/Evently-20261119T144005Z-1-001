import { NextResponse, type NextRequest } from "next/server";
import { ZodError, type ZodType } from "zod";
import { getDb, type DB } from "@/db";
import { AppError, forbidden, unauthorized } from "@/lib/errors";
import { getActor } from "@/lib/session";
import { rateLimit } from "@/lib/rate-limit";
import type { Actor } from "@/services/permissions";

type Ctx<P> = { req: NextRequest; db: DB; params: P };
type AuthedCtx<P> = Ctx<P> & { actor: Actor };

export function errorResponse(e: unknown): NextResponse {
  if (e instanceof AppError) return NextResponse.json({ error: { code: e.code, message: e.message, fields: e.fields } }, { status: e.status });
  if (e instanceof ZodError) {
    const fields: Record<string, string> = {};
    for (const i of e.issues) fields[i.path.join(".") || "_"] ??= i.message;
    return NextResponse.json({ error: { code: "invalid", message: "ข้อมูลไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง", fields } }, { status: 422 });
  }
  console.error("[api] unhandled error", e);
  return NextResponse.json({ error: { code: "internal", message: "เกิดข้อผิดพลาดภายในระบบ กรุณาลองใหม่อีกครั้ง" } }, { status: 500 });
}

/** CSRF defence in depth (cookies are already SameSite=Lax): reject cross-site mutating requests. */
function assertSameOrigin(req: NextRequest) {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return;
  if (req.headers.get("sec-fetch-site") === "cross-site") throw forbidden("คำขอจากต่างเว็บไซต์ไม่ได้รับอนุญาต");
  const origin = req.headers.get("origin"), host = req.headers.get("host");
  if (origin && host) {
    let o: string; try { o = new URL(origin).host; } catch { throw forbidden(); }
    if (o !== host) throw forbidden("คำขอจากต่างเว็บไซต์ไม่ได้รับอนุญาต");
  }
}

export function clientIp(req: NextRequest): string {
  // Only meaningful behind a trusted reverse proxy that sets/overwrites X-Forwarded-For.
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "unknown";
}

type RouteCtx<P> = { params: Promise<P> };
function wrap<P>(fn: (c: Ctx<P>) => Promise<Response | unknown>) {
  return async (req: NextRequest, ctx: RouteCtx<P>) => {
    try {
      assertSameOrigin(req);
      const res = await fn({ req, db: getDb(), params: await ctx.params });
      return res instanceof Response ? res : NextResponse.json(res ?? { ok: true });
    } catch (e) { return errorResponse(e); }
  };
}
/** Admin endpoint: requires a valid session; the service layer then enforces role/event permissions. */
export const authed = <P = Record<string, never>>(fn: (c: AuthedCtx<P>) => Promise<Response | unknown>) =>
  wrap<P>(async (c) => {
    const actor = await getActor();
    if (!actor) throw unauthorized();
    return fn({ ...c, actor });
  });
/** Public endpoint: no session, but per-IP rate-limited and body-size capped. */
export const publicRoute = <P = Record<string, never>>(name: string, limit: number, windowMs: number, fn: (c: Ctx<P>) => Promise<Response | unknown>) =>
  wrap<P>(async (c) => {
    if (!rateLimit(`${name}:${clientIp(c.req)}`, limit, windowMs)) throw new AppError(429, "rate_limited", "ส่งข้อมูลถี่เกินไป กรุณารอสักครู่แล้วลองใหม่");
    if (Number(c.req.headers.get("content-length") ?? 0) > 100_000) throw new AppError(413, "too_large", "ข้อมูลมีขนาดใหญ่เกินไป");
    return fn(c);
  });
export const plain = wrap;

export async function readJson<T>(req: NextRequest, schema: ZodType<T>): Promise<T> {
  let body: unknown;
  try { body = await req.json(); } catch { throw new AppError(400, "bad_json", "รูปแบบข้อมูลไม่ถูกต้อง"); }
  return schema.parse(body);
}
