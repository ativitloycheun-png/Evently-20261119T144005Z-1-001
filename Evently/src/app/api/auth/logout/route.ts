import { NextResponse } from "next/server";
import { plain } from "@/lib/api";
import { cookieOptions, SESSION_COOKIE } from "@/lib/session";
import { logout } from "@/services/auth";

export const POST = plain(async ({ req, db }) => {
  await logout(db, req.cookies.get(SESSION_COOKIE)?.value);
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, "", { ...cookieOptions(new Date(0)) });
  return res;
});
