import Link from "next/link";
import { kk } from "@/i18n/kk";
import { resolveReportAction } from "@/modules/content/actions";
import { listReports } from "@/modules/reports/service";

export const dynamic = "force-dynamic";

const t = kk.admin;
const TABS = [
  { status: "open", label: t.reportsOpen },
  { status: "fixed", label: t.reportsFixed },
  { status: "rejected", label: t.reportsRejected },
] as const;

/** FR-18: reports about mistakes in items. */
export default async function AdminReportsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status: raw } = await searchParams;
  const status = TABS.find((x) => x.status === raw)?.status ?? "open";
  const reports = await listReports(status);
  return (
    <>
      <h1>{t.reports}</h1>
      <p className="muted">{t.reportsIntro}</p>
      <div className="row-tight" style={{ marginBottom: 12 }}>
        {TABS.map((tab) => (
          <Link key={tab.status} className={`btn btn-small ${tab.status === status ? "" : "btn-secondary"}`} href={`/admin/reports?status=${tab.status}`}>
            {tab.label}
          </Link>
        ))}
      </div>
      {reports.length === 0 ? (
        <p className="muted">{t.reportsEmpty}</p>
      ) : (
        reports.map((r) => (
          <article key={r.id} className="card section" data-testid="report">
            <p className="muted small" style={{ marginTop: 0 }}>
              {r.createdAt.toLocaleString("ru-RU", { timeZone: "Asia/Almaty" })} · {t.from}: {r.user.displayName} ({r.user.email})
            </p>
            <p style={{ margin: "0 0 6px" }}>
              <Link href={`/admin/versions/${r.item.version.id}#item-${r.item.position}`}>
                Нұсқа {r.item.version.number}, {t.item} {r.item.position}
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
