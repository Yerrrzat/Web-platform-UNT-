import type { Metadata } from "next";
import { cookies } from "next/headers";
import { AppShell, type ShellUser } from "@/components/shell/Sidebar";
import { THEME_COOKIE } from "@/components/shell/theme";
import { kk } from "@/i18n/kk";
import { getCurrentUser } from "@/modules/auth/session";
import { getAccessContext } from "@/modules/billing/service";
import "@fontsource-variable/manrope";
import "@fontsource-variable/unbounded";
import "@fontsource/jetbrains-mono/400.css";
import "@fontsource/jetbrains-mono/700.css";
import "./globals.css";

export const metadata: Metadata = {
  title: kk.appName,
  description: kk.catalogue.subtitle,
};

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "")).toUpperCase() || "?";
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [user, store] = await Promise.all([getCurrentUser(), cookies()]);
  const theme = store.get(THEME_COOKIE)?.value === "dark" ? "dark" : "light";
  const ctx = user ? await getAccessContext(user) : null;
  const shellUser: ShellUser | null = user
    ? { displayName: user.displayName, initials: initials(user.displayName), role: user.role, premium: Boolean(ctx?.hasSubscription) }
    : null;

  return (
    <html lang={user?.locale ?? "kk"} data-theme={theme}>
      <body>
        <AppShell user={shellUser}>{children}</AppShell>
      </body>
    </html>
  );
}
