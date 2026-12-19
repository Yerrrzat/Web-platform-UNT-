import Link from "next/link";
import { LineChart } from "@/components/LineChart";
import { StatCard } from "@/components/StatCard";
import { getDict } from "@/i18n/server";
import { parsePeriod, periodParam, type Period } from "@/modules/analytics/metrics";
import { getDashboard, getStudentTable } from "@/modules/analytics/queries";
import { requireAdmin } from "@/modules/auth/session";

export const dynamic = "force-dynamic";

const PERIODS: Period[] = [7, 30, null];
/** Rows shown on the page; the CSV has all of them. */
const TABLE_LIMIT = 30;

function signed(v: number) {
  return `${v > 0 ? "+" : ""}${v}`;
}

function weekLabel(d: Date) {
  return `${String(d.getUTCDate()).padStart(2, "0")}.${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

/** Pilot metrics dashboard (FR-17), admins only. */
export default async function AnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<{ days?: string }>;
}) {
  const dict = await getDict();
  const t = dict.analytics;
  const percent = (v: number | null) => (v === null ? t.noData : `${v}%`);
  await requireAdmin("/admin/analytics"); // also checked in the admin layout
  const { days: raw } = await searchParams;
  const period = parsePeriod(raw);
  const param = periodParam(period);
  const [d, students] = await Promise.all([getDashboard(period), getStudentTable(period)]);
  const maxFunnel = Math.max(1, ...d.funnel.map((f) => f.users));
  const maxWeek = Math.max(1, ...d.weekly.map((w) => w.users));

  return (
    <>
      <div className="runner-top">
        <h1 style={{ margin: 0 }}>{t.title}</h1>
        <div className="period-switch" role="group" aria-label={t.title}>
          {PERIODS.map((p) => (
            <Link
              key={periodParam(p)}
              className={`btn ${p === period ? "" : "btn-secondary"}`}
              href={`?days=${periodParam(p)}`}
              aria-current={p === period ? "page" : undefined}
            >
              {p === null ? t.allTime : `${p} ${t.days(p)}`}
            </Link>
          ))}
        </div>
      </div>

      <div className="stats">
        <StatCard title={t.students} value={String(d.students)} />
        <StatCard title={t.attempts} value={String(d.attempts)} />
        <StatCard title={t.activation} value={percent(d.activation)} hint={t.activationHint} target={`${t.target}: 50%`} />
        <StatCard title={t.completion} value={percent(d.completion)} hint={t.completionHint} target={`${t.target}: 70%`} />
        <StatCard title={t.averageScore} value={percent(d.averageScore)} hint={t.averageScoreHint} />
        <StatCard
          title={t.growth}
          value={d.growth.average === null ? t.noData : `${signed(d.growth.average)} ${t.pp}`}
          hint={`${t.growthHint} · ${d.growth.students} ${t.basedOn(d.growth.students)}`}
          target={`${t.target}: +10 ${t.pp}`}
        />
        <StatCard title={t.conversion} value={percent(d.conversion)} hint={t.conversionHint} target={`${t.target}: 3%`} />
      </div>

      <div className="analytics-pair">
        <section className="card section" data-testid="weekly-active">
          <h2 style={{ marginTop: 0 }}>{t.weeklyTitle}</h2>
          <p className="muted small">{t.weeklyHint}</p>
          <div className="bars week-bars" role="img" aria-label={`${t.weeklyTitle}: ${d.weekly.map((w) => w.users).join(", ")}`}>
            {d.weekly.map((w, i) => (
              <div key={w.start.toISOString()} className={`bar-col ${i === d.weekly.length - 1 ? "current" : ""}`}>
                <span className="mono small">{w.users}</span>
                <div className="bar-stick" style={{ height: `${Math.max(3, (w.users / maxWeek) * 100)}%` }} />
                <span className="bar-cap small">{weekLabel(w.start)}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="card section">
          <h2 style={{ marginTop: 0 }}>{period === null ? t.dailyAllTitle : t.dailyTitle}</h2>
          <LineChart points={d.daily.map((p) => ({ label: p.day.slice(5), value: p.value }))} />
        </section>
      </div>

      <section className="card section" data-testid="funnel">
        <h2 style={{ marginTop: 0 }}>{t.funnelTitle}</h2>
        <p className="muted small">{t.funnelHint}</p>
        {d.funnel.map((f) => (
          <div key={f.name} className="funnel-row">
            <span>{t.funnel[f.name as keyof typeof t.funnel]}</span>
            <div className="bar">
              <div className="bar-fill" style={{ width: `${(f.users / maxFunnel) * 100}%` }} />
            </div>
            <strong>{f.users}</strong>
            <span className="funnel-share small muted">{f.ofPrevious === null || f.ofPrevious > 100 ? "" : `${f.ofPrevious}% ${t.ofPrevious}`}</span>
          </div>
        ))}
        <p style={{ marginBottom: 0 }}>
          <a className="btn btn-secondary" href={`/api/admin/events?days=${param}`}>
            {t.exportCsv}
          </a>
        </p>
      </section>

      <section className="card section" data-testid="pilot-students">
        <div className="section-head">
          <h2 style={{ margin: 0 }}>{t.studentsTitle}</h2>
          <a className="btn" href={`/api/admin/students?days=${param}`}>
            {t.exportStudents}
          </a>
        </div>
        <p className="muted small">{t.studentsHint}</p>
        {students.length > TABLE_LIMIT && (
          <p className="small" data-testid="table-limited">
            {t.tableLimited} {TABLE_LIMIT}, {t.tableTotal} {students.length} — {t.tableFullInCsv}
          </p>
        )}
        {students.length === 0 ? (
          <p className="muted">{t.noStudents}</p>
        ) : (
          <div className="table-wrap">
            <table className="pilot-table">
              <thead>
                <tr>
                  <th scope="col">{t.cols.id}</th>
                  <th scope="col">{t.cols.grade}</th>
                  <th scope="col">{t.cols.tests}</th>
                  <th scope="col">{t.cols.first}</th>
                  <th scope="col">{t.cols.last}</th>
                  <th scope="col">{t.cols.growth}</th>
                  <th scope="col">{t.cols.subscription}</th>
                </tr>
              </thead>
              <tbody>
                {students.slice(0, TABLE_LIMIT).map((r) => (
                  <tr key={r.id}>
                    <th scope="row">{r.id}</th>
                    <td>{r.grade ?? "—"}</td>
                    <td>{r.tests}</td>
                    <td>{r.first ?? "—"}</td>
                    <td>{r.last ?? "—"}</td>
                    <td className={r.growth !== null && r.growth > 0 ? "up" : undefined}>{r.growth === null ? "—" : signed(r.growth)}</td>
                    <td>
                      <span className={`badge ${r.subscribed ? "badge-ok" : ""}`}>{r.subscribed ? t.yes : t.no}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
