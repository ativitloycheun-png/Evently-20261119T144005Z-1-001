import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { actorFromToken, SESSION_TTL_MS } from "@/services/auth";
import type { Actor } from "@/services/permissions";

export const SESSION_COOKIE = "evently_session";
export const cookieOptions = (expires?: Date) => ({
  httpOnly: true, sameSite: "lax" as const, path: "/", secure: process.env.COOKIE_SECURE === "true",
  ...(expires ? { expires } : { maxAge: SESSION_TTL_MS / 1000 }),
});

export async function getActor(): Promise<Actor | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return actorFromToken(getDb(), token);
}
/** For server components/pages: redirects to /login when there is no valid session. */
export async function requireActor(): Promise<Actor> {
  const a = await getActor();
  if (!a) redirect("/login");
  return a;
}
