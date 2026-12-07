import { createHash, randomBytes } from "node:crypto";

/** Rules for one-time email links (FR-01, FR-02). Pure: no database. */

export type TokenPurpose = "verify_email" | "reset_password";

/** A password reset link expires after 60 minutes (FR-02); a verification link after 24 hours. */
export const TOKEN_TTL_MINUTES: Record<TokenPurpose, number> = {
  verify_email: 24 * 60,
  reset_password: 60,
};

/** A new link of the same kind can be requested once a minute. */
export const RESEND_COOLDOWN_SECONDS = 60;

/** 32 random bytes, URL-safe. Only its SHA-256 hash is stored, so a database leak gives no working links. */
export function newRawToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashToken(raw: string): string {
  return createHash("sha256").update(raw).digest("hex");
}

export function expiresAt(purpose: TokenPurpose, now: Date): Date {
  return new Date(now.getTime() + TOKEN_TTL_MINUTES[purpose] * 60_000);
}

export type StoredToken = { expiresAt: Date; usedAt: Date | null };

export function isTokenUsable(token: StoredToken | null, now: Date): token is StoredToken {
  return Boolean(token && !token.usedAt && token.expiresAt.getTime() > now.getTime());
}

export function canResend(lastCreatedAt: Date | null, now: Date): boolean {
  return !lastCreatedAt || now.getTime() - lastCreatedAt.getTime() >= RESEND_COOLDOWN_SECONDS * 1000;
}

/** Absolute link for an email. APP_URL is the public address of the site. */
export function appLink(pathname: string, raw: string): string {
  const base = (process.env.APP_URL || "http://localhost:3000").replace(/\/+$/, "");
  return `${base}${pathname}?token=${encodeURIComponent(raw)}`;
}
