"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { rememberLocale } from "@/i18n/remember";
import { getDict, getLocale } from "@/i18n/server";
import {
  changePasswordSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  loginSchema,
  profileSchema,
  registerSchema,
  toFieldErrors,
  type FieldErrors,
} from "./validation";
import { AuthError, authenticate, changePassword, registerUser, updateProfile } from "./service";
import { requestPasswordReset, resetPassword, sendVerificationEmail } from "./email-tokens";
import { authLimits, clientAddress } from "./rate-limit";
import { safeNext } from "./safe-next";
import { requireUser, setSessionCookie } from "./session";

/** Form actions for login, registration and account settings. */

export type FormState = { errors?: FieldErrors; ok?: boolean; values?: Record<string, string> };

async function address() {
  return clientAddress((await headers()).get("x-forwarded-for"));
}

export async function registerAction(_prev: FormState, form: FormData): Promise<FormState> {
  const dict = await getDict();
  const values = {
    displayName: String(form.get("displayName") ?? ""),
    email: String(form.get("email") ?? ""),
    grade: String(form.get("grade") ?? ""),
  };
  const parsed = registerSchema.safeParse({
    ...values,
    password: form.get("password"),
    consent: form.get("consent") === "on",
  });
  if (!parsed.success) return { errors: toFieldErrors(parsed.error, dict.validation), values };
  if (!authLimits.registration.take(await address())) return { errors: { email: dict.auth.tooMany }, values };
  try {
    const user = await registerUser({ ...parsed.data, locale: await getLocale() });
    await setSessionCookie(user);
  } catch (e) {
    if (e instanceof AuthError) return { errors: { email: dict.auth.errors[e.code] }, values };
    throw e;
  }
  redirect(safeNext(form.get("next")));
}

export async function loginAction(_prev: FormState, form: FormData): Promise<FormState> {
  const dict = await getDict();
  const values = { email: String(form.get("email") ?? "") };
  const parsed = loginSchema.safeParse({ email: values.email, password: form.get("password") });
  if (!parsed.success) return { errors: toFieldErrors(parsed.error, dict.validation), values };
  // counted before the check, so many tries at the same moment cannot slip through
  const from = await address();
  if (!authLimits.account.take(parsed.data.email) || !authLimits.address.take(from)) return { errors: { form: dict.auth.tooMany }, values };
  try {
    const user = await authenticate(parsed.data.email, parsed.data.password);
    authLimits.account.clear(parsed.data.email);
    authLimits.address.refund(from);
    await setSessionCookie(user);
    await rememberLocale(user.locale);
  } catch (e) {
    if (e instanceof AuthError) return { errors: { form: dict.auth.errors[e.code] }, values };
    throw e;
  }
  redirect(safeNext(form.get("next")));
}

export async function updateProfileAction(_prev: FormState, form: FormData): Promise<FormState> {
  const dict = await getDict();
  const user = await requireUser("/account");
  const parsed = profileSchema.safeParse({
    displayName: form.get("displayName"),
    grade: form.get("grade"),
    locale: form.get("locale"),
  });
  if (!parsed.success) return { errors: toFieldErrors(parsed.error, dict.validation) };
  await updateProfile(user.id, parsed.data);
  await rememberLocale(parsed.data.locale);
  return { ok: true };
}

export async function changePasswordAction(_prev: FormState, form: FormData): Promise<FormState> {
  const dict = await getDict();
  const user = await requireUser("/account/security");
  const parsed = changePasswordSchema.safeParse({
    current: form.get("current"),
    next: form.get("next"),
    repeat: form.get("repeat"),
  });
  if (!parsed.success) return { errors: toFieldErrors(parsed.error, dict.validation) };
  if (!authLimits.account.take(user.id)) return { errors: { current: dict.auth.tooMany } };
  try {
    await setSessionCookie(await changePassword(user.id, parsed.data.current, parsed.data.next));
    authLimits.account.clear(user.id);
  } catch (e) {
    if (e instanceof AuthError) return { errors: { current: dict.auth.errors[e.code] } };
    throw e;
  }
  return { ok: true };
}

/** Sends the verification link again (FR-01). */
export async function resendVerificationAction(): Promise<FormState> {
  const user = await requireUser("/account");
  if (user.emailVerifiedAt) return { ok: true };
  const sent = await sendVerificationEmail(user);
  return sent ? { ok: true } : { errors: { form: (await getDict()).auth.resendTooSoon } };
}

/** Always the same answer, whether the email is registered or not (FR-02). */
export async function forgotPasswordAction(_prev: FormState, form: FormData): Promise<FormState> {
  const dict = await getDict();
  const values = { email: String(form.get("email") ?? "") };
  const parsed = forgotPasswordSchema.safeParse(values);
  if (!parsed.success) return { errors: toFieldErrors(parsed.error, dict.validation), values };
  if (!authLimits.reset.take(await address())) return { errors: { email: dict.auth.tooMany }, values };
  // after the response, so its time does not show whether the account exists
  after(() => requestPasswordReset(parsed.data.email).catch((e) => console.error("password reset email failed", e)));
  return { ok: true, values };
}

export async function resetPasswordAction(_prev: FormState, form: FormData): Promise<FormState> {
  const dict = await getDict();
  const parsed = resetPasswordSchema.safeParse({
    token: form.get("token"),
    next: form.get("next"),
    repeat: form.get("repeat"),
  });
  if (!parsed.success) return { errors: toFieldErrors(parsed.error, dict.validation) };
  const user = await resetPassword(parsed.data.token, parsed.data.next);
  if (!user) return { errors: { form: dict.auth.resetBadLink } };
  await setSessionCookie(user);
  redirect("/?passwordReset=1");
}
