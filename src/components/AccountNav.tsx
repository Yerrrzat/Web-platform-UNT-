"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useDict } from "@/i18n/client";

export function AccountNav() {
  const dict = useDict();
  const links = [
    { href: "/account", label: dict.account.profile },
    { href: "/account/subscription", label: dict.account.subscription },
    { href: "/account/security", label: dict.account.security },
    { href: "/history", label: dict.nav.history },
  ];
  const path = usePathname();
  return (
    <nav className="tabs" aria-label={dict.account.title}>
      {links.map((l) => (
        <Link key={l.href} href={l.href} className="pill" aria-current={path === l.href ? "page" : undefined}>
          {l.label}
        </Link>
      ))}
    </nav>
  );
}
