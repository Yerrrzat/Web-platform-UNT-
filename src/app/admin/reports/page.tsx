import Link from "next/link";
import { formatDateTime } from "@/i18n/format";
import { getDict, getLocale } from "@/i18n/server";
import { resolveReportAction } from "@/modules/content/actions";
import { listReports } from "@/modules/reports/service";

export const dynamic = "force-dynamic";

const STATUSES = ["open", "fixed", "rejected"] as const;

/** FR-18: reports about mistakes in items. */
export default async function AdminReportsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const dict = await getDict();
  const locale = await getLocale();
  const t = dict.admin;
  const labels = { open: t.reportsOpen, fixed: t.reportsFixed, rejected: t.reportsRejected };
  const { status: raw } = await searchParams;
  const status = STATUSES.find((x) => x === raw) ?? "open";
  const reports = await listReports(status);
  return (
    <>
      <h1>{t.reports}</h1>
      <p className="muted">{t.reportsIntro}</p>
      <div className="row-tight" style={{ marginBottom: 12 }}>
        {STATUSES.map((s) => (
          <Link key={s} className={`btn btn-small ${s === status ? "" : "btn-secondary"}`} href={`/admin/reports?status=${s}`}>
            {labels[s]}
          </Link>
        ))}
      </div>
      {reports.length === 0 ? (
        <p className="muted">{t.reportsEmpty}</p>
      ) : (
        reports.map((r) => (
          <article key={r.id} className="card section" data-testid="report">
            <p className="muted small" style={{ marginTop: 0 }}>
              {formatDateTime(r.createdAt, locale)} · {t.from}: {r.user.displayName} ({r.user.email})
            </p>
            <p style={{ margin: "0 0 6px" }}>
              <Link href={`/admin/versions/${r.item.version.id}#item-${r.item.position}`}>
                {dict.version(r.item.version.number)}, {t.item} {r.item.position}
              </Link>
              <span className="muted"> — {String((r.item.body as { text?: string }).text ?? "").slice(0, 120)}</span>
            </p>
            <blockquote className="report-quote">{r.comment}</blockquote>
            {status === "open" && (
              <div className="row-tight">
                {(["fixed", "rejected"] as const).map((s) => (
                  <form key={s} action={resolveReportAction}>
                    <input type="hidden" name="reportId" value={r.id} />
                    <input type="hidden" name="status" value={s} />
                    <button className={`btn btn-small ${s === "rejected" ? "btn-secondary" : ""}`}>{s === "fixed" ? t.markFixed : t.markRejected}</button>
                  </form>
                ))}
              </div>
            )}
          </article>
        ))
      )}
    </>
  );
}
