import { randomBytes } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { invalid } from "@/lib/errors";

/**
 * File storage abstraction. `LocalDiskStorage` is the only driver implemented (fine for a single server / mounted volume).
 * For S3/R2/GCS, implement `Storage` and return it from `getStorage()` — binary data never goes in the database.
 */
export interface Storage {
  save(data: Buffer, ext: string): Promise<string>; // returns public URL path
  remove(url: string): Promise<void>;
  read(name: string): Promise<Buffer | null>;
}

export const MAX_IMAGE_BYTES = 3 * 1024 * 1024;
export const UPLOAD_NAME_RE = /^[a-f0-9]{32}\.(png|jpg|webp)$/;
export const MIME_BY_EXT: Record<string, string> = { png: "image/png", jpg: "image/jpeg", webp: "image/webp" };

/** Detect the real image type from magic bytes (never trust the client's filename/MIME). SVG is deliberately unsupported (script risk). */
export function sniffImage(b: Buffer): "png" | "jpg" | "webp" | null {
  if (b.length > 12 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpg";
  if (b.length > 12 && b.subarray(0, 4).toString() === "RIFF" && b.subarray(8, 12).toString() === "WEBP") return "webp";
  return null;
}
export function assertImage(b: Buffer): "png" | "jpg" | "webp" {
  if (b.length === 0) throw invalid("ไม่พบไฟล์");
  if (b.length > MAX_IMAGE_BYTES) throw invalid("ไฟล์ใหญ่เกิน 3 MB");
  const ext = sniffImage(b);
  if (!ext) throw invalid("รองรับเฉพาะไฟล์ PNG, JPG, WebP");
  return ext;
}

class LocalDiskStorage implements Storage {
  constructor(private dir: string) {}
  async save(data: Buffer, ext: string) {
    await fs.mkdir(this.dir, { recursive: true });
    const name = `${randomBytes(16).toString("hex")}.${ext}`;
    await fs.writeFile(path.join(this.dir, name), data, { flag: "wx" });
    return `/uploads/${name}`;
  }
  async remove(url: string) {
    const name = url.replace(/^\/uploads\//, "");
    if (UPLOAD_NAME_RE.test(name)) await fs.rm(path.join(this.dir, name), { force: true });
  }
  async read(name: string) {
    if (!UPLOAD_NAME_RE.test(name)) return null;
    return fs.readFile(path.join(this.dir, name)).catch(() => null);
  }
}

let instance: Storage | null = null;
export function getStorage(): Storage {
  return (instance ??= new LocalDiskStorage(path.resolve(process.env.UPLOAD_DIR || "./uploads")));
}
export function setStorageForTests(s: Storage | null) { instance = s; }
