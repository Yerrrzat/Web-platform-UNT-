import { z } from "zod";
import type { Dictionary } from "@/i18n";
import { LOCALES } from "@/i18n/locale";

/**
 * Input rules for registration, login and profile (FR-01, FR-02). Pure, no database.
 * The schemas give message keys; toFieldErrors() turns them into the language of the page.
 */

type Messages = Dictionary["validation"];
const msg = (key: keyof Messages) => key;

export const PASSWORD_MIN = 8;

const email = z
  .string()
  .trim()
  .toLowerCase()
  .email(msg("email"));

const password = z
  .string()
  .min(PASSWORD_MIN, msg("passwordShort"))
  .max(72, msg("passwordLong"))
  .regex(/[A-Za-zА-Яа-яӘәҒғҚқҢңӨөҰұҮүҺһІі]/, msg("passwordLetter"))
  .regex(/\d/, msg("passwordDigit"));

const displayName = z
  .string()
  .trim()
  .min(2, msg("nameShort"))
  .max(60, msg("nameLong"));

/** Grade is optional: empty field = not set */
const grade = z.preprocess(
  (v) => (v === "" || v === null || v === undefined ? undefined : Number(v)),
  z.number().int().min(9, msg("grade")).max(11, msg("grade")).optional(),
);

export const registerSchema = z.object({
  displayName,
  email,
  password,
  grade,
  // consent to the privacy policy (minors: parent/guardian consent, NFR-05)
  consent: z.literal(true, { errorMap: () => ({ message: msg("consent") }) }),
});

export const loginSchema = z.object({
  email,
  password: z.string().min(1, msg("passwordEmpty")),
});

export const profileSchema = z.object({
  displayName,
  grade,
  locale: z.enum(LOCALES),
});

export const changePasswordSchema = z
  .object({
    current: z.string().min(1, msg("passwordCurrent")),
    next: password,
    repeat: z.string(),
  })
  .refine((d) => d.next === d.repeat, { message: msg("passwordsDiffer"), path: ["repeat"] });

export const forgotPasswordSchema = z.object({ email });

export const resetPasswordSchema = z
  .object({
    token: z.string().min(1, msg("link")),
    next: password,
    repeat: z.string(),
  })
  .refine((d) => d.next === d.repeat, { message: msg("passwordsDiffer"), path: ["repeat"] });

export type FieldErrors = Record<string, string>;

function messageFor(key: string, m: Messages) {
  if (!(key in m)) return m.other;
  const text = m[key as keyof Messages];
  return typeof text === "function" ? text(PASSWORD_MIN) : text;
}

/** Turns zod issues into { field: first message } for the form. */
export function toFieldErrors(error: z.ZodError, m: Messages): FieldErrors {
  const out: FieldErrors = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    if (!out[key]) out[key] = messageFor(issue.message, m);
  }
  return out;
}
