import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { createEmailToken, consumeEmailToken, requestPasswordReset, resetPassword, verifyEmail } from "@/modules/auth/email-tokens";
import { authenticate, registerUser } from "@/modules/auth/service";
import { SessionError, startAttempt } from "@/modules/session/service";

const hasDb = Boolean(process.env.DATABASE_URL);

/** Email verification (FR-01) and password reset (FR-02) against PostgreSQL. */
describe.skipIf(!hasDb)("email links (PostgreSQL)", () => {
  const email = `it-mail-${Date.now()}@test.local`;
  let userId = "";
  let versionId = "";
  const n = 80000 + Math.floor(Math.random() * 9000);

  beforeAll(async () => {
    const user = await registerUser({ displayName: "Mail Test", email, password: "Parol2026" });
    userId = user.id;
    const version = await prisma.testVersion.create({
      data: { number: n, title: "Mail test version", status: "published", access: "free", timeLimitMin: 10 },
    });
    versionId = version.id;
  });

  afterAll(async () => {
    await prisma.testVersion.deleteMany({ where: { number: n } });
    await prisma.event.deleteMany({ where: { userId } });
    await prisma.user.deleteMany({ where: { email } });
    await prisma.$disconnect();
  });

  it("registration sends a verification link and the account starts unverified", async () => {
    const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
    expect(user.emailVerifiedAt).toBeNull();
    expect(await prisma.emailToken.count({ where: { userId, purpose: "verify_email" } })).toBe(1);
  });

  it("an unverified student cannot start a test", async () => {
    await expect(startAttempt(userId, versionId)).rejects.toMatchObject({ code: "email_not_verified" });
    await expect(startAttempt(userId, versionId)).rejects.toBeInstanceOf(SessionError);
  });

  it("the verification link verifies the email once", async () => {
    const raw = await createEmailToken(userId, "verify_email");
    expect(await prisma.emailToken.count({ where: { userId, purpose: "verify_email", usedAt: null } })).toBe(1);
    const user = await verifyEmail(raw);
    expect(user?.emailVerifiedAt).toBeInstanceOf(Date);
    expect(await verifyEmail(raw)).toBeNull();
    const { attempt } = await startAttempt(userId, versionId);
    expect(attempt.userId).toBe(userId);
  });

  it("a link of one kind does not work for the other", async () => {
    const raw = await createEmailToken(userId, "verify_email");
    expect(await consumeEmailToken(raw, "reset_password")).toBeNull();
  });

  it("the reset link expires after 60 minutes", async () => {
    const issued = new Date(Date.now() - 61 * 60_000);
    const raw = await createEmailToken(userId, "reset_password", issued);
    expect(await resetPassword(raw, "Late2026pass")).toBeNull();
  });

  it("resets the password with a fresh link, once", async () => {
    await prisma.emailToken.deleteMany({ where: { userId, purpose: "reset_password" } });
    await requestPasswordReset(email);
    expect(await prisma.emailToken.count({ where: { userId, purpose: "reset_password", usedAt: null } })).toBe(1);
    const raw = await createEmailToken(userId, "reset_password");
    expect(await resetPassword(raw, "Fresh2026pass")).not.toBeNull();
    expect((await authenticate(email, "Fresh2026pass")).id).toBe(userId);
    expect(await resetPassword(raw, "Again2026pass")).toBeNull();
  });

  it("a reset request for an unknown email does nothing and does not fail", async () => {
    await expect(requestPasswordReset("nobody-here@test.local")).resolves.toBeUndefined();
  });
});
