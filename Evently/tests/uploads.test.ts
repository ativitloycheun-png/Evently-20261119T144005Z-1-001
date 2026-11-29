import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { DB } from "@/db";
import { addBanner, removeBanner, setLogo, MAX_BANNERS } from "@/services/assets";
import { assertImage, sniffImage } from "@/services/storage";
import { getEvent } from "@/services/events";
import { mkEvent, mkUser, resetDb, testDb } from "./helpers";

const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(64)]);
const JPG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(64)]);
let db: DB;
beforeAll(async () => { db = await testDb(); });
beforeEach(() => resetDb(db));

describe("image uploads", () => {
  it("accepts real PNG/JPG/WebP by magic bytes only", () => {
    expect(sniffImage(PNG)).toBe("png"); expect(sniffImage(JPG)).toBe("jpg");
    expect(sniffImage(Buffer.concat([Buffer.from("RIFF"), Buffer.alloc(4), Buffer.from("WEBP"), Buffer.alloc(8)]))).toBe("webp");
    expect(() => assertImage(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'))).toThrow(/PNG/);
    expect(() => assertImage(Buffer.from("GIF89a....................."))).toThrow();
    expect(() => assertImage(Buffer.concat([PNG, Buffer.alloc(3 * 1024 * 1024)]))).toThrow(/3 MB/);
  });
  it("stores logo/banners per event, caps banners, and needs manage rights", async () => {
    const mgr = await mkUser(db, "event_manager"), other = await mkUser(db, "event_manager"), rv = await mkUser(db, "report_viewer");
    const ev = await mkEvent(db, mgr);
    const logo = await setLogo(db, mgr, ev.id, PNG);
    expect(logo).toMatch(/^\/uploads\/[a-f0-9]{32}\.png$/);
    for (let i = 0; i < MAX_BANNERS; i++) await addBanner(db, mgr, ev.id, JPG, `b${i}`);
    await expect(addBanner(db, mgr, ev.id, JPG, "x")).rejects.toMatchObject({ status: 409 });
    await removeBanner(db, mgr, ev.id, 0);
    expect((await getEvent(db, mgr, ev.id)).bannerConfig).toHaveLength(MAX_BANNERS - 1);
    await expect(setLogo(db, other, ev.id, PNG)).rejects.toMatchObject({ status: 403 });
    await expect(addBanner(db, rv, ev.id, JPG, "x")).rejects.toMatchObject({ status: 403 });
  });
});
