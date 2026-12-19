import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/db";
import { changePassword } from "@/modules/auth/service";
import { hashPassword } from "@/modules/auth/password";
import { createEmailToken, resetPassword } from "@/modules/auth/email-tokens";
import { userFromToken } from "@/modules/auth/session";
import { createSessionToken } from "@/modules/auth/token";
import { importVersion } from "@/modules/content/importer";
import type { VersionFile } from "@/modules/content/validate";
import { trackEvent } from "@/modules/events/track";
import { checkPracticeAnswer, nextPracticeItem } from "@/modules/practice/service";
import { getAttemptHistory, getAttemptResult } from "@/modules/results/queries";
import { closeExpiredAttempts } from "@/modules/session/expired";
import { getAttemptView, saveAnswer, startAttempt, submitAttempt } from "@/modules/session/service";

const hasDb = Boolean(process.env.DATABASE_URL);

/** Requests that arrive together, edits of content in use, and sessions after a password change. */
describe.skipIf(!hasDb)("hardening (PostgreSQL)", () => {
  const n = 60000 + Math.floor(Math.random() * 9000);
  const TOPIC = `T${n}`;
  const OPTIONS = ["A", "B", "C", "D"].map((id) => ({ id, text: id.toLowerCase() }));
  const users: string[] = [];
  let versionId = "";
  let items: { id: string; position: number }[] = [];

  async function student() {
    const u = await prisma.user.create({
      data: { email: `it-hard-${n}-${users.length}@test.local`, displayName: "Hardening", emailVerifiedAt: new Date(), passwordHash: await hashPassword("Parol2026") },
    });
    users.push(u.id);
    return u;
  }

  const file = (key: string, topicOfLast = TOPIC): VersionFile => ({
    number: n,
    items: [1, 2, 3].map((position) => ({
      position,
      type: "single" as const,
      body: { text: `q${position}`, blocks: [] },
      options: OPTIONS,
      answerKey: { correct: key },
      explanation: `because ${key}`,
      maxPoints: 1,
      topic: position === 3 ? topicOfLast : TOPIC,
    })),
  });
  const open = { status: "published" as const, access: "free" as const };

  beforeAll(async () => {
    await prisma.topic.create({ data: { code: TOPIC, nameKk: TOPIC, nameRu: TOPIC } });
    versionId = (await importVersion(prisma, file("B"), open)).version.id;
    items = await prisma.item.findMany({ where: { versionId }, orderBy: { position: "asc" } });
  });

  afterAll(async () => {
    await prisma.testVersion.deleteMany({ where: { number: n } });
    await prisma.topic.deleteMany({ where: { code: TOPIC } });
    await prisma.event.deleteMany({ where: { userId: { in: users } } });
    await prisma.user.deleteMany({ where: { id: { in: users } } });
    await prisma.$disconnect();
  });

  it("several starts at once open one attempt", async () => {
    const u = await student();
    const started = await Promise.all([1, 2, 3, 4].map(() => startAttempt(u.id, versionId)));
    expect(new Set(started.map((s) => s.attempt.id)).size).toBe(1);
    expect(started.filter((s) => !s.resumed)).toHaveLength(1);
    expect(await prisma.event.count({ where: { userId: u.id, name: "test_start" } })).toBe(1);
  });

  it("several submits at once finish the test once", async () => {
    const u = await student();
    const { attempt } = await startAttempt(u.id, versionId);
    await saveAnswer(attempt.id, u.id, { itemId: items[0].id, response: { choice: "B" } });
    const results = await Promise.all([1, 2, 3].map(() => submitAttempt(attempt.id, u.id)));
    expect(results.map((r) => r.score)).toEqual([1, 1, 1]);
    expect(results.filter((r) => !r.alreadySubmitted)).toHaveLength(1);
    expect(await prisma.event.count({ where: { userId: u.id, name: "test_finish" } })).toBe(1);
  });

  it("an answer sent together with the submit is either scored or refused", async () => {
    const u = await student();
    for (let i = 0; i < 15; i++) {
      const { attempt } = await startAttempt(u.id, versionId);
      const [saved, submitted] = await Promise.allSettled([
        saveAnswer(attempt.id, u.id, { itemId: items[0].id, response: { choice: "B" } }),
        submitAttempt(attempt.id, u.id),
      ]);
      expect(submitted.status).toBe("fulfilled");
      if (saved.status === "rejected") expect(saved.reason).toMatchObject({ code: "submitted", status: 409 });
      const answer = await prisma.answer.findUniqueOrThrow({ where: { attemptId_itemId: { attemptId: attempt.id, itemId: items[0].id } } });
      expect(answer.points).toBe(saved.status === "fulfilled" ? 1 : 0);
    }
  });

  it("closes overdue attempts with answers, at their deadline, and leaves empty ones alone", async () => {
    const [u, empty] = [await student(), await student()];
    const past = new Date("2020-01-01T10:00:00Z"); // older than anything else in the database
    const { attempt } = await startAttempt(u.id, versionId, past);
    await saveAnswer(attempt.id, u.id, { itemId: items[0].id, response: { choice: "B" } }, past);
    const other = await startAttempt(empty.id, versionId, past);

    expect(await closeExpiredAttempts(new Date(attempt.deadlineAt.getTime() + 30_000))).toBe(0);
    expect(await closeExpiredAttempts(new Date(attempt.deadlineAt.getTime() + 3600_000))).toBe(1);
    const [h] = await getAttemptHistory(u.id);
    expect(h).toMatchObject({ attemptId: attempt.id, score: 1 });
    expect(h.submittedAt).toEqual(attempt.deadlineAt);
    expect((await prisma.attempt.findUniqueOrThrow({ where: { id: other.attempt.id } })).submittedAt).toBeNull();
  });

  it("practice gives no key of a test that is being taken, nor of another topic", async () => {
    const u = await student();
    await prisma.subscription.create({ data: { userId: u.id, plan: "monthly", status: "active", paidUntil: new Date(Date.now() + 86400_000) } });
    const me = { id: u.id, role: "student" as const };
    const topic = { kind: "topic" as const, topic: TOPIC };
    const { attempt } = await startAttempt(u.id, versionId);
    expect(await nextPracticeItem(me, topic)).toBeNull();
    await expect(checkPracticeAnswer(me, topic, items[0].id, { choice: "A" })).rejects.toMatchObject({ code: "forbidden" });
    await submitAttempt(attempt.id, u.id);
    await expect(checkPracticeAnswer(me, { kind: "topic", topic: "LOG" }, items[0].id, { choice: "A" })).rejects.toMatchObject({ code: "forbidden" });
    expect((await checkPracticeAnswer(me, topic, items[0].id, { choice: "A" })).correct).toBe("B");
  });

  it("an edited key does not touch attempts started before the edit", async () => {
    const [done, running] = [await student(), await student()];
    const a = (await startAttempt(done.id, versionId)).attempt;
    await saveAnswer(a.id, done.id, { itemId: items[0].id, response: { choice: "B" } });
    await submitAttempt(a.id, done.id);
    const b = (await startAttempt(running.id, versionId)).attempt;
    await saveAnswer(b.id, running.id, { itemId: items[0].id, response: { choice: "B" } });

    await importVersion(prisma, file("A"), open);
    // importing the same file again is not an edit
    await importVersion(prisma, file("A"), open);
    expect(await prisma.itemRevision.count({ where: { item: { versionId } } })).toBe(3);

    expect((await submitAttempt(b.id, running.id)).score).toBe(1);
    for (const [id, user] of [[a.id, done.id], [b.id, running.id]]) {
      const r = await getAttemptResult(id, user);
      if (r?.status !== "submitted") throw new Error("not submitted");
      expect(r.items[0]).toMatchObject({ status: "correct", explanation: "because B" });
      expect(r.items[0].correctAnswer).toContain("B");
    }
    const c = (await startAttempt(done.id, versionId)).attempt;
    await saveAnswer(c.id, done.id, { itemId: items[0].id, response: { choice: "A" } });
    expect((await submitAttempt(c.id, done.id)).score).toBe(1);
    expect((await getAttemptView(c.id, done.id)).items).toHaveLength(3);
  });

  it("a failed import changes nothing", async () => {
    const before = await prisma.item.findMany({ where: { versionId }, orderBy: { position: "asc" } });
    await expect(importVersion(prisma, file("D", "missing"), open)).rejects.toThrow(/Unknown topic/);
    expect(await prisma.item.findMany({ where: { versionId }, orderBy: { position: "asc" } })).toEqual(before);
  });

  it("a new password ends the sessions opened before it", async () => {
    vi.stubEnv("AUTH_SECRET", "hardening-secret-0123456789-0123456789");
    const u = await student();
    const token = (version: number) => createSessionToken({ sub: u.id, role: "student", version }, process.env.AUTH_SECRET!);
    const old = await token(u.sessionVersion);
    expect((await userFromToken(old))?.id).toBe(u.id);

    const changed = await changePassword(u.id, "Parol2026", "Parol2027");
    expect(await userFromToken(old)).toBeNull();
    const fresh = await token(changed.sessionVersion);
    expect((await userFromToken(fresh))?.id).toBe(u.id);

    await resetPassword(await createEmailToken(u.id, "reset_password"), "Parol2028");
    expect(await userFromToken(fresh)).toBeNull();
    vi.unstubAllEnvs();
  });

  it("a failed analytics write does not break the action", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(trackEvent("login", "00000000-0000-4000-8000-000000000000")).resolves.toBeUndefined();
    expect(log).toHaveBeenCalledOnce();
    log.mockRestore();
  });
});
