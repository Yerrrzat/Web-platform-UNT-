import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { createSessionToken, secureCookies, SESSION_TTL_SECONDS, verifySessionToken, type UserRole } from "./token";

/** Cookie-based login session. */

export const SESSION_COOKIE = "session";

function secret() {
  return process.env.AUTH_SECRET ?? "";
}

export async function setSessionCookie(user: { id: string; role: UserRole; sessionVersion: number }) {
  const token = await createSessionToken({ sub: user.id, role: user.role, version: user.sessionVersion }, secret());
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: secureCookies(),
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function clearSessionCookie() {
  const store = await cookies();
  store.set(SESSION_COOKIE, "", { path: "/", maxAge: 0 });
}

/** The user of a session token, or null if the token is bad or was issued before the last password change. */
export async function userFromToken(token: string | undefined) {
  const payload = await verifySessionToken(token, secret());
  if (!payload) return null;
  const user = await prisma.user.findUnique({ where: { id: payload.sub } });
  return user && user.sessionVersion === payload.version ? user : null;
}

/** The logged-in user, or null. Read once per page render: the layout, the page and the language all ask for it. */
export const getCurrentUser = cache(async () => {
  const store = await cookies();
  return userFromToken(store.get(SESSION_COOKIE)?.value);
});

/** For pages: sends guests to the login page and brings them back afterwards. */
export async function requireUser(returnTo: string) {
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(returnTo)}`);
  return user;
}

/** Teachers (and admins) manage classes. */
export async function requireTeacher(returnTo: string) {
  const user = await requireUser(returnTo);
  if (user.role !== "teacher" && user.role !== "admin") redirect("/");
  return user;
}

export async function requireAdmin(returnTo: string) {
  const user = await requireUser(returnTo);
  if (user.role !== "admin") redirect("/");
  return user;
}
