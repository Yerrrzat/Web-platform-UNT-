import Link from "next/link";
import { VersionSwitches } from "@/components/admin/VersionSwitches";
import { kk } from "@/i18n/kk";
import { listVersionsForAdmin, recentVersionChanges } from "@/modules/content/admin";

export const dynamic = "force-dynamic";

const t = kk.admin;

function describe(c: Awaited<ReturnType<typeof recentVersionChanges>>[number]) {
  const p = c.props;
  if (c.name === "admin_import") return `Нұсқа ${p.number} ${t.logImport}`;
  if (p.field === "role") return `${c.email}: ${t.role} ${t.roles[p.from as "student"] ?? p.from} → ${t.roles[p.to as "teacher"] ?? p.to}`;
  const field = t.logField[p.field as "status" | "access"] ?? String(p.field);
  const label = (v: unknown) => (t as Record<string, unknown>)[String(v)] ?? String(v);
  return `Нұсқа ${p.number}: ${field} ${String(label(p.from))} → ${String(label(p.to))}`;
}

/** Version management: status, access, preview (FR-15). */
export default async function AdminVersionsPage() {
  const [versions, changes] = await Promise.all([listVersionsForAdmin(), recentVersionChanges()]);
  return (
    <>
      <h1>{t.versionsTitle}</h1>
      <p className="muted">{t.versionsHint}</p>
      <div className="card table-wrap">
        <table className="data admin-table">
          <thead>
            <tr>
              <th>{t.number}</th>
              <th>{t.status}</th>
              <th>{t.access}</th>
              <th>{t.items}</th>
              <th>{t.attempts}</th>
              <th>{t.actions}</th>
            </tr>
          </thead>
          <tbody>
            {versions.map((v) => (
              <tr key={v.id} data-testid={`admin-version-${v.number}`}>
                <td>
                  <Link href={`/admin/versions/${v.id}`}>{v.title}</Link>
                </td>
                <td>
                  <span className={`badge ${v.status === "draft" ? "badge-gray" : ""}`}>{v.status === "published" ? t.published : t.draft}</span>
                </td>
                <td>
                  <span className={`badge ${v.access === "premium" ? "badge-amber" : ""}`}>{v.access === "free" ? t.free : t.premium}</span>
                </td>
                <td>{v.items}</td>
                <td>{v.attempts}</td>
                <td>
                  <div className="row-tight">
                    <Link className="btn btn-small btn-secondary" href={`/admin/versions/${v.id}`}>
                      {t.preview}
                    </Link>
                    <VersionSwitches id={v.id} status={v.status} access={v.access} />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <section className="card section">
        <h2 style={{ marginTop: 0 }}>{t.logTitle}</h2>
        {changes.length === 0 ? (
          <p className="muted">{t.logEmpty}</p>
        ) : (
          <ul className="log">
            {changes.map((c) => (
              <li key={c.id}>
                <span className="muted small">{c.at.toLocaleString("ru-RU", { timeZone: "Asia/Almaty" })}</span> · <strong>{c.admin}</strong> · {describe(c)}
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
