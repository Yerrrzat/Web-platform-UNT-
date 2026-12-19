import { Prisma } from "@prisma/client";
import type { Dictionary } from "@/i18n";
import type { Locale } from "@/i18n/locale";
import { prisma } from "@/lib/db";
import { trackEvent } from "@/modules/events/track";
import { sendVerificationEmail } from "./email-tokens";
import { hashPassword, verifyPassword } from "./password";

/** Registration, login and profile changes (FR-01, FR-02). */

export class AuthError extends Error {
  constructor(public code: keyof Dictionary["auth"]["errors"]) {
    super(code);
  }
}

export async function registerUser(input: {
  displayName: string;
  email: string;
  password: string;
  grade?: number;
  locale?: Locale;
}) {
  try {
    const user = await prisma.user.create({
      data: {
        email: input.email,
        displayName: input.displayName,
        grade: input.grade ?? null,
        locale: input.locale,
        passwordHash: await hashPassword(input.password),
      },
    });
    await trackEvent("registration", user.id);
    // the account works even if the mail server is down; the student can resend the link later
    await sendVerificationEmail(user).catch((e) => console.error("verification email failed", e));
    return user;
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      throw new AuthError("email_taken");
    }
    throw e;
  }
}

/** Same error for unknown email and wrong password, so emails cannot be guessed. */
export async function authenticate(email: string, password: string) {
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !(await verifyPassword(password, user.passwordHash))) {
    throw new AuthError("invalid_credentials");
  }
  await trackEvent("login", user.id);
  return user;
}

export async function updateProfile(
  userId: string,
  data: { displayName: string; grade?: number; locale: Locale },
) {
  return prisma.user.update({
    where: { id: userId },
    data: { displayName: data.displayName, grade: data.grade ?? null, locale: data.locale },
  });
}

export async function setLocale(userId: string, locale: Locale) {
  await prisma.user.update({ where: { id: userId }, data: { locale } });
}

/** Signs the account out on every device; the caller gives the current device a new cookie. */
export async function changePassword(userId: string, current: string, next: string) {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  if (!(await verifyPassword(current, user.passwordHash))) {
    throw new AuthError("wrong_password");
  }
  return prisma.user.update({
    where: { id: userId },
    data: { passwordHash: await hashPassword(next), sessionVersion: { increment: 1 } },
  });
}
