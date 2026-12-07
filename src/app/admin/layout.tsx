import Link from "next/link";
import { kk } from "@/i18n/kk";
import { requireAdmin } from "@/modules/auth/session";
import { countOpenReports } from "@/modules/reports/service";

/** Every /admin page is for admins only (the check also runs in each action and API route). */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin("/admin/versions");
  const t = kk.admin;
  const open = await countOpenReports();
  return (
    <>
      <nav className="admin-nav" aria-label={kk.nav.admin}>
        <Link href="/admin/versions">{t.versions}</Link>
        <Link href="/admin/import">{t.import}</Link>
        <Link href="/admin/reports">
          {t.reports}
          {open > 0 && <span className="badge badge-amber" style={{ marginLeft: 6 }}>{open}</span>}
        </Link>
        <Link href="/admin/users">{t.users}</Link>
        <Link href="/admin/analytics">{t.analytics}</Link>
      </nav>
      {children}
    </>
  );
}
