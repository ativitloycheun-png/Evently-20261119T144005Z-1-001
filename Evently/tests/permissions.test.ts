import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { DB } from "@/db";
import { createEvent, deleteEvent, getEvent, listEvents, updateEvent } from "@/services/events";
import { saveFields } from "@/services/fields";
import { saveSurveyDraft } from "@/services/surveys";
import { eventReport } from "@/services/reports";
import { registrationsTable } from "@/services/exports";
import { createUser, listUsers, setEventAdmins, updateUser } from "@/services/users";
import { actorFromToken, login } from "@/services/auth";
import { eventAdmins } from "@/db/schema";
import { mkEvent, mkUser, resetDb, T, testDb } from "./helpers";
import { randomUUID } from "node:crypto";

let db: DB;
beforeAll(async () => { db = await testDb(); });
beforeEach(() => resetDb(db));

describe("role-based access (enforced in the service layer)", () => {
  it("super admin sees and manages everything", async () => {
    const sa = await mkUser(db, "super_admin"), mgr = await mkUser(db, "event_manager");
    const ev = await mkEvent(db, mgr);
    expect((await listEvents(db, sa)).map((r) => r.event.id)).toContain(ev.id);
    await expect(updateEvent(db, sa, ev.id, { name: "Renamed" })).resolves.toMatchObject({ name: "Renamed" });
  });

  it("event manager only reaches events they created/are assigned to", async () => {
    const a = await mkUser(db, "event_manager"), b = await mkUser(db, "event_manager");
    const evA = await mkEvent(db, a), evB = await mkEvent(db, b, { name: "Other Event" });
    expect((await listEvents(db, a)).map((r) => r.event.id)).toEqual([evA.id]);
    await expect(getEvent(db, a, evB.id)).rejects.toMatchObject({ status: 403 });
    await expect(updateEvent(db, a, evB.id, { name: "hack" })).rejects.toMatchObject({ status: 403 });
    await expect(saveFields(db, a, evB.id, [])).rejects.toMatchObject({ status: 403 });
    await expect(eventReport(db, a, evB.id)).rejects.toMatchObject({ status: 403 });
    await expect(registrationsTable(db, a, evB.id)).rejects.toMatchObject({ status: 403 });
    await expect(deleteEvent(db, a, evB.id)).rejects.toMatchObject({ status: 403 });
  });

  it("report viewer is read-only: can report/export assigned events, cannot manage or create", async () => {
    const sa = await mkUser(db, "super_admin"), rv = await mkUser(db, "report_viewer"), mgr = await mkUser(db, "event_manager");
    const ev = await mkEvent(db, mgr);
    await expect(eventReport(db, rv, ev.id)).rejects.toMatchObject({ status: 403 }); // not assigned yet
    await setEventAdmins(db, sa, ev.id, [mgr.id, rv.id]);
    await expect(eventReport(db, rv, ev.id)).resolves.toBeTruthy();
    await expect(registrationsTable(db, rv, ev.id)).resolves.toBeTruthy();
    await expect(updateEvent(db, rv, ev.id, { name: "x" })).rejects.toMatchObject({ status: 403 });
    await expect(saveSurveyDraft(db, rv, ev.id, { title: "t", description: "", questions: [] })).rejects.toMatchObject({ status: 403 });
    await expect(createEvent(db, rv, { name: "Nope", description: "", startsAt: T("2026-10-20T02:00:00Z"), endsAt: T("2026-10-21T02:00:00Z"), themeColor: "#6558e8" })).rejects.toMatchObject({ status: 403 });
  });

  it("user & assignment management is super-admin only", async () => {
    const mgr = await mkUser(db, "event_manager"), rv = await mkUser(db, "report_viewer");
    const ev = await mkEvent(db, mgr);
    for (const a of [mgr, rv]) {
      await expect(listUsers(db, a)).rejects.toMatchObject({ status: 403 });
      await expect(createUser(db, a, { name: "x", email: "x@t.test", password: "password-123456", role: "super_admin" })).rejects.toMatchObject({ status: 403 });
      await expect(updateUser(db, a, rv.id, { role: "super_admin" })).rejects.toMatchObject({ status: 403 });
      await expect(setEventAdmins(db, a, ev.id, [a.id])).rejects.toMatchObject({ status: 403 });
    }
  });

  it("cannot demote or disable the last active super admin", async () => {
    const sa = await mkUser(db, "super_admin");
    await expect(updateUser(db, sa, sa.id, { role: "event_manager" })).rejects.toMatchObject({ status: 422 });
    await expect(updateUser(db, sa, sa.id, { status: "disabled" })).rejects.toMatchObject({ status: 422 });
    const sa2 = await mkUser(db, "super_admin");
    await expect(updateUser(db, sa, sa2.id, { status: "disabled" })).resolves.toBeTruthy();
  });

  it("assigning an unknown user is rejected and unknown event is 404", async () => {
    const sa = await mkUser(db, "super_admin"), mgr = await mkUser(db, "event_manager");
    const ev = await mkEvent(db, mgr);
    await expect(setEventAdmins(db, sa, ev.id, [randomUUID()])).rejects.toMatchObject({ status: 422 });
    await expect(getEvent(db, sa, randomUUID())).rejects.toMatchObject({ status: 404 });
    await setEventAdmins(db, sa, ev.id, []);
    expect(await db.select().from(eventAdmins)).toHaveLength(0);
  });
});

describe("authentication", () => {
  it("logs in, resolves the session, and rejects wrong password / unknown email with the same error", async () => {
    const sa = await mkUser(db, "super_admin", "boss");
    const ok = await login(db, "BOSS@t.test", "password-123456");
    expect((await actorFromToken(db, ok.token))?.id).toBe(sa.id);
    const e1 = await login(db, "boss@t.test", "wrong-password").catch((e) => e);
    const e2 = await login(db, "nobody@t.test", "wrong-password").catch((e) => e);
    expect(e1).toMatchObject({ status: 401, message: e2.message });
  });
  it("expired sessions and disabled users stop working immediately", async () => {
    const sa = await mkUser(db, "super_admin"), other = await mkUser(db, "event_manager", "worker");
    const s = await login(db, "worker@t.test", "password-123456", T("2026-01-01T00:00:00Z"));
    expect(await actorFromToken(db, s.token, T("2026-01-01T11:00:00Z"))).toBeTruthy();
    expect(await actorFromToken(db, s.token, T("2026-01-01T13:00:00Z"))).toBeNull(); // 12h TTL
    const live = await login(db, "worker@t.test", "password-123456");
    await updateUser(db, sa, other.id, { status: "disabled" });
    expect(await actorFromToken(db, live.token)).toBeNull();
    await expect(login(db, "worker@t.test", "password-123456")).rejects.toMatchObject({ status: 401 });
  });
});
