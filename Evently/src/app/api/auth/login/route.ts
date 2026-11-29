import { NextResponse } from "next/server";
import { AppError } from "@/lib/errors";
import { clientIp, plain, readJson } from "@/lib/api";
import { loginSchema } from "@/lib/schemas";
import { rateLimit } from "@/lib/rate-limit";
import { cookieOptions, SESSION_COOKIE } from "@/lib/session";
import { login } from "@/services/auth";

export const POST = plain(async ({ req, db }) => {
  const body = await readJson(req, loginSchema);
  const ip = clientIp(req);
  // Throttle by IP and by target account to slow credential stuffing / password guessing.
  if (!rateLimit(`login-ip:${ip}`, 30, 15 * 60_000) || !rateLimit(`login:${body.email.toLowerCase()}`, 8, 15 * 60_000))
    throw new AppError(429, "rate_limited", "พยายามเข้าสู่ระบบบ่อยเกินไป กรุณารอ 15 นาทีแล้วลองใหม่");
  const { token, expiresAt, actor } = await login(db, body.email, body.password);
  const res = NextResponse.json({ user: { name: actor.name, role: actor.role } });
  res.cookies.set(SESSION_COOKIE, token, cookieOptions(expiresAt));
  return res;
});
