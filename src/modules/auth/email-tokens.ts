import { dictionary } from "@/i18n";
import { toLocale } from "@/i18n/locale";
import { prisma } from "@/lib/db";
import { sendMail } from "@/modules/mail/mailer";
import { resetPasswordMail, verifyEmailMail } from "@/modules/mail/templates";
import { appLink, canResend, expiresAt, hashToken, isTokenUsable, newRawToken, type TokenPurpose } from "./email-token-rules";
import { hashPassword } from "./password";

/** Email verification (FR-01) and password reset (FR-02) through one-time links. */

/** Creates a new link; older unused links of the same kind stop working. Returns the raw token (only for the email). */
export async function createEmailToken(userId: string, purpose: TokenPurpose, now = new Date()) {
  const raw = newRawToken();
  await prisma.$transaction([
    prisma.emailToken.updateMany({ where: { userId, purpose, usedAt: null }, data: { usedAt: now } }),
    prisma.emailToken.create({ data: { userId, purpose, tokenHash: hashToken(raw), expiresAt: expiresAt(purpose, now), createdAt: now } }),
  ]);
  return raw;
}

/** Uses a link once. Returns the user id, or null if the link is unknown, used or expired. */
export async function consumeEmailToken(raw: string, purpose: TokenPurpose, now = new Date()) {
  if (!raw) return null;
  const token = await prisma.emailToken.findUnique({ where: { tokenHash: hashToken(raw) } });
  if (!token || token.purpose !== purpose || !isTokenUsable(token, now)) return null;
  // the update only succeeds once, even if the link is opened twice at the same time
  const used = await prisma.emailToken.updateMany({ where: { id: token.id, usedAt: null }, data: { usedAt: now } });
  return used.count === 1 ? token.userId : null;
}

async function lastTokenTime(userId: string, purpose: TokenPurpose) {
  const last = await prisma.emailToken.findFirst({ where: { userId, purpose }, orderBy: { createdAt: "desc" } });
  return last?.createdAt ?? null;
}

/** Sends the verification link. Returns false if the user asked less than a minute ago. */
export async function sendVerificationEmail(user: { id: string; email: string; displayName: string; locale: string }, now = new Date()) {
  if (!canResend(await lastTokenTime(user.id, "verify_email"), now)) return false;
  const raw = await createEmailToken(user.id, "verify_email", now);
  await sendMail(verifyEmailMail(dictionary(toLocale(user.locale)).mail, user.email, user.displayName, appLink("/verify-email", raw)));
  return true;
}

export async function verifyEmail(raw: string, now = new Date()) {
  const userId = await consumeEmailToken(raw, "verify_email", now);
  if (!userId) return null;
  return prisma.user.update({ where: { id: userId }, data: { emailVerifiedAt: now } });
}

/**
 * Sends a reset link if the account exists. The caller always shows the same message,
 * so nobody can find out which emails are registered.
 */
export async function requestPasswordReset(email: string, now = new Date()) {
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) return;
  if (!canResend(await lastTokenTime(user.id, "reset_password"), now)) return;
  const raw = await createEmailToken(user.id, "reset_password", now);
  await sendMail(resetPasswordMail(dictionary(toLocale(user.locale)).mail, user.email, user.displayName, appLink("/reset-password", raw)));
}

/** Sets a new password with a reset link and ends all sessions. Opening the link from the email also proves the address. */
export async function resetPassword(raw: string, newPassword: string, now = new Date()) {
  const userId = await consumeEmailToken(raw, "reset_password", now);
  if (!userId) return null;
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  return prisma.user.update({
    where: { id: userId },
    data: {
      passwordHash: await hashPassword(newPassword),
      emailVerifiedAt: user.emailVerifiedAt ?? now,
      sessionVersion: { increment: 1 },
    },
  });
}
