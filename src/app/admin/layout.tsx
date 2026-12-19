import Link from "next/link";
import { getDict } from "@/i18n/server";
import { requireAdmin } from "@/modules/auth/session";
import { countOpenReports } from "@/modules/reports/service";

/** Every /admin page is for admins only (the check also runs in each action and API route). */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const dict = await getDict();
  await requireAdmin("/admin/versions");
  const t = dict.admin;
  const open = await countOpenReports();
  return (
    <>
      <nav className="admin-nav" aria-label={dict.nav.admin}>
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
