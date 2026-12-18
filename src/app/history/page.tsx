import Link from "next/link";
import { kk } from "@/i18n/kk";
import { requireUser } from "@/modules/auth/session";
import { getAttemptHistory } from "@/modules/results/queries";

export const dynamic = "force-dynamic";

const t = kk.history;

const fmt = (d: Date) => d.toLocaleDateString("ru-RU", { timeZone: "Asia/Almaty" });

/** History (drill "EntHistory"): tiles, a bar per attempt, then every attempt with its review (FR-10). */
export default async function HistoryPage() {
  const user = await requireUser("/history");
  const history = await getAttemptHistory(user.id);
  const percents = history.map((h) => h.percent);
  const average = percents.length ? Math.round(percents.reduce((a, b) => a + b, 0) / percents.length) : null;
  const bars = history.slice(-12);

  return (
    <>
      <header className="page-head">
        <h1>{t.title}</h1>
        <p>{t.lead}</p>
      </header>

      {history.length === 0 ? (
        <section className="card">
          <p className="muted" style={{ marginTop: 0 }}>
            {t.empty}
          </p>
          <Link className="btn" href="/start">
            {kk.home.startVariant}
          </Link>
        </section>
      ) : (
        <>
          <section className="tiles">
            <div className="tile tile-card">
              <span className="tile-label">{t.count}</span>
              <span className="tile-value">{history.length}</span>
            </div>
            <div className="tile tile-card">
              <span className="tile-label">{t.average}</span>
              <span className="tile-value">{average}%</span>
            </div>
            <div className="tile tile-card">
              <span className="tile-label">{t.best}</span>
              <span className="tile-value">{Math.max(...percents)}%</span>
            </div>
            <div className="tile tile-card">
              <span className="tile-label">{t.last}</span>
              <span className="tile-value">{percents[percents.length - 1]}%</span>
            </div>
          </section>

          <section className="card section">
            <h2 className="section-title" style={{ marginBottom: 4 }}>
              {t.chartTitle}
            </h2>
            <p className="muted" style={{ marginTop: 0 }}>
              {history.length >= 2 ? t.chartLead : t.chartHint}
            </p>
            <div className="bars" role="img" aria-label={t.chartTitle}>
              {bars.map((h) => (
                <div key={h.attemptId} className="bar-col">
                  <span className="mono small muted">{h.percent}%</span>
                  <div className="bar-stick" style={{ height: `${Math.max(4, h.percent)}%` }} />
                  <span className="bar-cap small">{h.versionTitle.replace(/\D+/g, "№")}</span>
                </div>
              ))}
            </div>
          </section>

          <section className="card section history-list">
            <h2 className="section-title">{t.listTitle}</h2>
            {[...history].reverse().map((h) => (
              <div key={h.attemptId} className="history-row" data-testid="history-row">
                <div className="history-main">
                  <strong>{h.versionTitle}</strong>
                  <span className="muted small">{fmt(h.submittedAt)}</span>
                </div>
                <div className="history-bar">
                  <div className="bar" role="progressbar" aria-label={h.versionTitle} aria-valuenow={h.percent} aria-valuemin={0} aria-valuemax={100}>
                    <div className="bar-fill" style={{ width: `${h.percent}%` }} />
                  </div>
                  <span className="history-percent">{h.percent}%</span>
                </div>
                <span className="muted small history-score">
                  {h.score} / {h.max}
                </span>
                <Link className="btn btn-secondary btn-small" href={`/results/${h.attemptId}`}>
                  {t.review}
                </Link>
              </div>
            ))}
          </section>
        </>
      )}
    </>
  );
}
