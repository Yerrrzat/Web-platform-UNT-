import { jwtVerify, SignJWT } from "jose";

/**
 * Signed session token stored in an httpOnly cookie (FR-02).
 * HS256 with AUTH_SECRET; contains the user id, the role and the session version:
 * a password change raises the version in the database, so older tokens stop working.
 */
export type UserRole = "student" | "teacher" | "admin";
export type SessionPayload = { sub: string; role: UserRole; version: number };

const ROLES: readonly string[] = ["student", "teacher", "admin"];

export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days

function key(secret: string) {
  if (!secret || secret.length < 32) {
    throw new Error("AUTH_SECRET must be at least 32 characters");
  }
  return new TextEncoder().encode(secret);
}

export async function createSessionToken(
  payload: SessionPayload,
  secret: string,
  ttlSeconds = SESSION_TTL_SECONDS,
): Promise<string> {
  return new SignJWT({ role: payload.role, sv: payload.version })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime(`${ttlSeconds}s`)
    .sign(key(secret));
}

/** Returns the payload, or null if the token is missing, forged or expired. */
export async function verifySessionToken(
  token: string | undefined,
  secret: string,
): Promise<SessionPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key(secret), { algorithms: ["HS256"] });
    if (!payload.sub || typeof payload.role !== "string" || !ROLES.includes(payload.role)) return null;
    // tokens issued before versions existed count as version 0
    const version = typeof payload.sv === "number" ? payload.sv : 0;
    return { sub: payload.sub, role: payload.role as UserRole, version };
  } catch {
    return null;
  }
}

/**
 * The Secure flag in production, unless the site is served over plain http (APP_URL=http://…):
 * WebKit drops Secure cookies on http://localhost, so login would silently fail in CI and in a local `next start`.
 */
export function secureCookies(env: { NODE_ENV?: string; APP_URL?: string } = process.env) {
  return env.NODE_ENV === "production" && !(env.APP_URL ?? "").startsWith("http://");
}
