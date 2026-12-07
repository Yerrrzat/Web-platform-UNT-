import { describe, expect, it } from "vitest";
import { appLink, canResend, expiresAt, hashToken, isTokenUsable, newRawToken } from "@/modules/auth/email-token-rules";

/** One-time email links (FR-01, FR-02). */
describe("email token rules", () => {
  const now = new Date("2026-12-07T10:00:00Z");

  it("a reset link expires after 60 minutes, a verification link after 24 hours", () => {
    expect(expiresAt("reset_password", now).toISOString()).toBe("2026-12-07T11:00:00.000Z");
    expect(expiresAt("verify_email", now).toISOString()).toBe("2026-12-08T10:00:00.000Z");
  });

  it("a link works once and only before it expires", () => {
    const exp = expiresAt("reset_password", now);
    expect(isTokenUsable({ expiresAt: exp, usedAt: null }, new Date("2026-12-07T10:59:59Z"))).toBe(true);
    expect(isTokenUsable({ expiresAt: exp, usedAt: null }, new Date("2026-12-07T11:00:00Z"))).toBe(false);
    expect(isTokenUsable({ expiresAt: exp, usedAt: now }, now)).toBe(false);
    expect(isTokenUsable(null, now)).toBe(false);
  });

  it("tokens are random and only their hash is stored", () => {
    const a = newRawToken();
    const b = newRawToken();
    expect(a).not.toBe(b);
    expect(a.length).toBeGreaterThanOrEqual(43);
    expect(hashToken(a)).toMatch(/^[0-9a-f]{64}$/);
    expect(hashToken(a)).not.toContain(a);
  });

  it("a new link can be requested once a minute", () => {
    expect(canResend(null, now)).toBe(true);
    expect(canResend(new Date(now.getTime() - 30_000), now)).toBe(false);
    expect(canResend(new Date(now.getTime() - 60_000), now)).toBe(true);
  });

  it("builds an absolute link from APP_URL", () => {
    const old = process.env.APP_URL;
    process.env.APP_URL = "https://unt.example.kz/";
    expect(appLink("/reset-password", "a+b")).toBe("https://unt.example.kz/reset-password?token=a%2Bb");
    process.env.APP_URL = old;
  });
});
