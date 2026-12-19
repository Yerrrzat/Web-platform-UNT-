import Link from "next/link";
import type { Dictionary } from "@/i18n";
import { getDict, getLocale } from "@/i18n/server";
import { requireUser } from "@/modules/auth/session";
import { getProgress } from "@/modules/progress/service";
import type { Recommendation } from "@/modules/progress/forecast";

export const dynamic = "force-dynamic";

function recLink(r: Recommendation, nextVersionId: string | null) {
  if (r.kind === "practice_topic") return `/practice/${r.topic}`;
  if (r.kind === "mistakes") return "/mistakes";
  return nextVersionId ? `/start?v=${r.versionNumber}` : "/start";
}

function recText(r: Recommendation, names: Map<string, string>, dict: Dictionary) {
  const t = dict.progress;
  if (r.kind === "practice_topic") return `${t.rec.practice_topic}: ${names.get(r.topic) ?? r.topic} (${r.percent}%)`;
  if (r.kind === "mistakes") return `${t.rec.mistakes}: ${r.count} ${dict.mistakes.count(r.count)}`;
  return `${t.rec[r.kind]}: ${dict.version(r.versionNumber)}`;
}

/** Score forecast, weak topics and recommendations. */
export default async function ProgressPage() {
  const dict = await getDict();
  const locale = await getLocale();
  const t = dict.progress;
  const user = await requireUser("/progress");
  const p = await getProgress(user, locale);
  const names = new Map(p.stats.map((s) => [s.topic, s.name]));
  return (
    <>
      <h1>{t.title}</h1>
      <div className="grid">
        <section className="card" data-testid="forecast">
          <h2 style={{ marginTop: 0, fontSize: "1.1rem" }}>{t.forecast}</h2>
          {p.forecast ? (
            <>
              <p className="score-big" style={{ margin: "4px 0" }}>
                ≈ {p.forecast.estimate} / 50
              </p>
              <p className="muted" style={{ margin: 0 }}>
                {t.range}: {p.forecast.low}–{p.forecast.high} · {t.trend[p.forecast.trend]}
              </p>
              <p className="muted small">
                {t.basedOn(p.forecast.basedOn)}
              </p>
            </>
          ) : (
            <p className="muted">{t.noData}</p>
          )}
        </section>
        <section className="card">
          <h2 style={{ marginTop: 0, fontSize: "1.1rem" }}>{t.next}</h2>
          {p.recs.length === 0 ? (
            <p className="muted">
              {t.noRecs} <Link href="/account/subscription">{dict.nav.subscription}</Link> · <Link href="/demo">{dict.nav.demo}</Link>
            </p>
          ) : (
            <ol className="recs">
              {p.recs.map((r, i) => (
                <li key={i}>
                  <Link href={recLink(r, p.nextVersionId)}>{recText(r, names, dict)}</Link>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>

      <section className="card section">
        <h2 style={{ marginTop: 0, fontSize: "1.1rem" }}>{t.weak}</h2>
        {p.weak.length === 0 ? (
          <p className="muted">{t.weakEmpty}</p>
        ) : (
          <ul>
            {p.weak.map((w) => (
              <li key={w.topic}>
                <Link href={`/practice/${w.topic}`}>{w.name}</Link> — {w.percent}% ({w.answered} {t.answered(w.answered)})
              </li>
            ))}
          </ul>
        )}
      </section>

      {p.stats.length > 0 && (
        <section className="card section">
          <h2 style={{ marginTop: 0, fontSize: "1.1rem" }}>{t.topics}</h2>
          {p.stats.map((s) => (
            <div key={s.topic} className="bar-row">
              <span className="bar-label">{s.name}</span>
              <div className="bar">
                <div className="bar-fill" style={{ width: `${s.percent}%` }} />
              </div>
              <span className="small">
                {s.percent}% · {s.answered}
              </span>
            </div>
          ))}
        </section>
      )}
    </>
  );
}
