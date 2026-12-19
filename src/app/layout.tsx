import type { Metadata } from "next";
import { cookies } from "next/headers";
import { AppShell, type ShellUser } from "@/components/shell/Sidebar";
import { THEME_COOKIE } from "@/components/shell/theme";
import { LocaleProvider } from "@/i18n/client";
import { getDict, getLocale } from "@/i18n/server";
import { getCurrentUser } from "@/modules/auth/session";
import { getAccessContext } from "@/modules/billing/service";
// every font here must have all the Kazakh letters (tests/unit/fonts.test.ts)
import "@fontsource-variable/montserrat";
import "@fontsource-variable/onest";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/700.css";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const dict = await getDict();
  return { title: dict.appName, description: dict.catalogue.subtitle };
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "")).toUpperCase() || "?";
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [user, store, locale] = await Promise.all([getCurrentUser(), cookies(), getLocale()]);
  const theme = store.get(THEME_COOKIE)?.value === "dark" ? "dark" : "light";
  const ctx = user ? await getAccessContext(user) : null;
  const shellUser: ShellUser | null = user
    ? { displayName: user.displayName, initials: initials(user.displayName), role: user.role, premium: Boolean(ctx?.hasSubscription) }
    : null;

  return (
    <html lang={locale} data-theme={theme}>
      <body>
        <LocaleProvider locale={locale}>
          <AppShell user={shellUser}>{children}</AppShell>
        </LocaleProvider>
      </body>
    </html>
  );
}
