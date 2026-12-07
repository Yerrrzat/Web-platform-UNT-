import Link from "next/link";
import { kk } from "@/i18n/kk";
import { requireAdmin } from "@/modules/auth/session";

/** Every /admin page is for admins only (the check also runs in each action and API route). */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin("/admin/versions");
  const t = kk.admin;
  return (
    <>
      <nav className="admin-nav" aria-label={kk.nav.admin}>
        <Link href="/admin/versions">{t.versions}</Link>
        <Link href="/admin/import">{t.import}</Link>
        <Link href="/admin/analytics">{t.analytics}</Link>
      </nav>
      {children}
    </>
  );
}
