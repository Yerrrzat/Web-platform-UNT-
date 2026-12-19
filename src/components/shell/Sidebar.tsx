"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import type { Dictionary } from "@/i18n";
import { useDict } from "@/i18n/client";
import { LanguageSwitch } from "./LanguageSwitch";
import { ThemeToggle } from "./ThemeToggle";

/** Stroke icons (24×24), same style as the drill prototype. */
const ICONS = {
  home: "M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10",
  variant: "M6 3h8l4 4v14H6zM14 3v4h4M9 13l2 2 4-4",
  practice: "M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8zM18 15l.8 2.2L21 18l-2.2.8L18 21l-.8-2.2L15 18l2.2-.8z",
  mistakes: "M12 9v4M12 17h.01M10.3 3.9L2.4 17.5A2 2 0 0 0 4.1 20.5h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z",
  progress: "M4 20V10M10 20V4M16 20v-7M22 20H2",
  history: "M12 8v4l3 2M3.05 11a9 9 0 1 1 .5 4M3 4v5h5",
  python: "M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16",
  demo: "M5 3l14 9-14 9z",
  teacher: "M17 20v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2M10 10a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM21 20v-2a4 4 0 0 0-3-3.9M16 2.1a4 4 0 0 1 0 7.8",
  admin: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2V21a2 2 0 0 1-4 0v-.1a1.7 1.7 0 0 0-2.9-1.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0-1.2-2.9H3a2 2 0 0 1 0-4h.1a1.7 1.7 0 0 0 1.2-2.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 2.9-1.2V3a2 2 0 0 1 4 0v.1a1.7 1.7 0 0 0 2.9 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0 1.2 2.9H21a2 2 0 0 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z",
  plan: "M2 7h20v12H2zM2 11h20",
  login: "M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3",
  logout: "M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9",
  menu: "M3 6h18M3 12h18M3 18h18",
} as const;

export function Icon({ name, size = 20 }: { name: keyof typeof ICONS; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={ICONS[name]} />
    </svg>
  );
}

export type ShellUser = {
  displayName: string;
  initials: string;
  role: "student" | "teacher" | "admin";
  premium: boolean;
};

type Item = { href: string; label: string; icon: keyof typeof ICONS; match?: string[] };

function groupsFor(user: ShellUser | null, n: Dictionary["nav"]): { label?: string; items: Item[] }[] {
  if (!user) {
    return [
      {
        items: [
          { href: "/", label: n.overview, icon: "home" },
          { href: "/demo", label: n.demo, icon: "demo" },
          { href: "/python", label: n.python, icon: "python" },
        ],
      },
    ];
  }
  const groups: { label?: string; items: Item[] }[] = [
    {
      items: [
        { href: "/", label: n.overview, icon: "home" },
        { href: "/start", label: n.start, icon: "variant", match: ["/test/", "/results/"] },
        { href: "/practice", label: n.practice, icon: "practice" },
        { href: "/mistakes", label: n.mistakes, icon: "mistakes" },
        { href: "/progress", label: n.progress, icon: "progress" },
        { href: "/history", label: n.history, icon: "history" },
        { href: "/python", label: n.python, icon: "python" },
      ],
    },
  ];
  const extra: Item[] = [];
  if (user.role === "teacher" || user.role === "admin") extra.push({ href: "/teacher", label: n.teacher, icon: "teacher" });
  if (user.role === "admin") extra.push({ href: "/admin/versions", label: n.admin, icon: "admin", match: ["/admin/"] });
  if (extra.length) groups.push({ label: n.manage, items: extra });
  return groups;
}

function isActive(path: string, item: Item) {
  if (item.href === "/") return path === "/";
  if (path === item.href || path.startsWith(item.href + "/")) return true;
  return item.match?.some((m) => path.startsWith(m)) ?? false;
}

/** Navigation in a column on the left; on a phone it slides out from the menu button. */
export function AppShell({ user, children }: { user: ShellUser | null; children: React.ReactNode }) {
  const dict = useDict();
  const n = dict.nav;
  const path = usePathname();
  const [open, setOpen] = useState(false);

  // a link was followed: close the phone menu
  useEffect(() => setOpen(false), [path]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const brand = (
    <Link href="/" className="brand" aria-label={dict.appName}>
      <span className="brand-mark" aria-hidden="true">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
          <path d="M4 7h4a2.5 2.5 0 1 1 5 0h4v4a2.5 2.5 0 1 1 0 5v4h-4a2.5 2.5 0 1 0-5 0H4v-4a2.5 2.5 0 1 0 0-5z" />
        </svg>
      </span>
      <span>
        <span className="brand-name">{n.brand}</span>
        <br />
        <span className="brand-chip">{n.brandChip}</span>
      </span>
    </Link>
  );

  return (
    <div className={`shell ${open ? "menu-open" : ""}`}>
      <header className="topbar">
        {brand}
        <LanguageSwitch />
        <button type="button" className="icon-btn menu-btn" aria-expanded={open} aria-controls="sidebar" onClick={() => setOpen(true)}>
          <Icon name="menu" /> <span className="menu-word">{n.menu}</span>
        </button>
      </header>
      <button type="button" className="side-backdrop" aria-label={n.closeMenu} tabIndex={-1} onClick={() => setOpen(false)} />

      <aside id="sidebar" className="sidebar">
        {brand}
        {groupsFor(user, n).map((g, gi) => (
          <nav key={gi} className="side-group" aria-label={g.label ?? n.mainNav}>
            {g.label && <span className="side-label">{g.label}</span>}
            {g.items.map((item) => (
              <Link key={item.href} href={item.href} className="side-link" aria-current={isActive(path, item) ? "page" : undefined}>
                <Icon name={item.icon} />
                {item.label}
              </Link>
            ))}
          </nav>
        ))}

        <div className="side-bottom">
          <LanguageSwitch />
          {user ? (
            <>
              <Link href="/account" className="side-user" aria-current={path.startsWith("/account") ? "page" : undefined}>
                <span className="avatar">{user.initials}</span>
                <span style={{ minWidth: 0 }}>
                  <span className="side-user-name" style={{ display: "block" }}>
                    {user.displayName}
                  </span>
                  <span className="side-user-plan">{user.premium ? n.planPremium : n.planFree}</span>
                </span>
              </Link>
              {!user.premium && (
                <Link href="/account/subscription" className="side-link">
                  <Icon name="plan" />
                  {n.subscription}
                </Link>
              )}
              <div className="side-actions">
                <ThemeToggle />
                <form action="/logout" method="post">
                  <button className="icon-btn" type="submit" title={n.logout}>
                    <Icon name="logout" size={18} />
                    {n.logout}
                  </button>
                </form>
              </div>
            </>
          ) : (
            <div className="side-guest">
              <Link href="/register" className="btn">
                {n.register}
              </Link>
              <Link href="/login" className="btn btn-secondary">
                {n.login}
              </Link>
              <ThemeToggle />
            </div>
          )}
        </div>
      </aside>

      <main className="container">{children}</main>
    </div>
  );
}
