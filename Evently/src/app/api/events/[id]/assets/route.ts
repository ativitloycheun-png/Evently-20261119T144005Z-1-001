import { z } from "zod";
import { authed, readJson } from "@/lib/api";
import { AppError } from "@/lib/errors";
import { addBanner, removeBanner, removeLogo, setLogo } from "@/services/assets";
import { MAX_IMAGE_BYTES } from "@/services/storage";

type P = { id: string };
export const POST = authed<P>(async ({ req, db, actor, params }) => {
  if (Number(req.headers.get("content-length") ?? 0) > MAX_IMAGE_BYTES + 100_000) throw new AppError(413, "too_large", "ไฟล์ใหญ่เกิน 3 MB");
  const form = await req.formData().catch(() => { throw new AppError(400, "bad_form", "รูปแบบการอัปโหลดไม่ถูกต้อง"); });
  const file = form.get("file"), kind = form.get("kind");
  if (!(file instanceof File)) throw new AppError(422, "invalid", "ไม่พบไฟล์");
  const data = Buffer.from(await file.arrayBuffer());
  if (kind === "logo") return { url: await setLogo(db, actor, params.id, data) };
  if (kind === "banner") return { url: await addBanner(db, actor, params.id, data, String(form.get("alt") ?? "")) };
  throw new AppError(422, "invalid", "ชนิดไฟล์ไม่ถูกต้อง");
});
export const DELETE = authed<P>(async ({ req, db, actor, params }) => {
  const b = await readJson(req, z.object({ kind: z.enum(["logo", "banner"]), index: z.number().int().min(0).optional() }));
  if (b.kind === "logo") await removeLogo(db, actor, params.id);
  else await removeBanner(db, actor, params.id, b.index ?? -1);
  return { ok: true };
});
