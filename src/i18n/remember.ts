import { cookies } from "next/headers";
import { secureCookies } from "@/modules/auth/token";
import { LOCALE_COOKIE, toLocale } from "./locale";

/** Keeps the language in this browser for a year, so it stays after logging out. */
export async function rememberLocale(locale: string) {
  (await cookies()).set(LOCALE_COOKIE, toLocale(locale), {
    httpOnly: true,
    sameSite: "lax",
    secure: secureCookies(),
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
}
