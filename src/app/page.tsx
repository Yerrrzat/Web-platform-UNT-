import Link from "next/link";
import { ResendVerificationForm } from "@/components/forms/ResendVerificationForm";
import { StartTestButton } from "@/components/StartTestButton";
import { kk } from "@/i18n/kk";
import { getCurrentUser } from "@/modules/auth/session";
import { getAccessContext } from "@/modules/billing/service";
import { listPublishedVersions } from "@/modules/catalogue/catalogue";
import { studentClasses } from "@/modules/classes/service";
import { getDashboard } from "@/modules/dashboard/service";

export const dynamic = "force-dynamic";

const t = kk.catalogue;
const h = kk.home;

const fmt = (d: Date) => d.toLocaleDateString("ru-RU", { timeZone: "Asia/Almaty" });

function Icon({ path }: { path: string }) {
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={path} />
    </svg>
  );
}

export default async function HomePage({ searchParams }: { searchParams: Promise<{ passwordReset?: string }> }) {
  const { passwordReset } = await searchParams;
  const user = await getCurrentUser();
  const ctx = await getAccessContext(user);
  const [versions, classes, dash] = await Promise.all([
    listPublishedVersions(ctx),
    user?.role === "student" ? studentClasses(user.id) : Promise.resolve([]),
    user ? getDashboard(user) : Promise.resolve(null),
  ]);
  const assignments = classes.flatMap((c) =>
    c.assignments.filter((a) => a.version.status === "published").map((a) => ({ ...a, className: c.name })),
  );
  const next = dash?.nextVersionId ? versions.find((v) => v.id === dash.nextVersionId) : null;
  const weakNames = dash?.topics.filter((x) => x.weak).slice(0, 2).map((x) => x.name) ?? [];

  return (
    <div className="home">
      <section className="hero">
        <h1 className="hero-title">
          {h.heroA} <span className="hero-accent">{h.heroB}</span>
        </h1>
        <p className="hero-text">{h.heroText}</p>
      </section>

      {passwordReset && <div className="success">{kk.auth.passwordResetDone}</div>}
      {user && !user.emailVerifiedAt && <ResendVerificationForm />}

      {dash?.open.map((a) => (
        <Link key={a.attemptId} href={`/test/${a.attemptId}`} className="continue-banner" data-testid="continue-banner">
          <span>
            {a.title} · {h.started} {fmt(a.startedAt)} · {a.answered} {h.answered}
          </span>
          <strong>{h.continueAttempt}</strong>
        </Link>
      ))}

      {!user && (
        <>
          <section className="card section demo-cta" data-testid="demo-cta">
            <div>
              <h2 style={{ margin: "0 0 4px", fontSize: "1.15rem" }}>{kk.demo.homeTitle}</h2>
              <p className="muted" style={{ margin: 0 }}>
                {kk.demo.homeText}
              </p>
            </div>
            <Link className="btn" href="/demo">
              {kk.demo.cta}
            </Link>
          </section>
          <div className="feature-row">
            {h.guestCards.map((c) => (
              <article key={c.title} className="feature-card">
                <h2>{c.title}</h2>
                <p className="muted">{c.text}</p>
              </article>
            ))}
          </div>
        </>
      )}

      {dash && (
        <>
          <div className="big-cards">
            <article className="big-card main">
              <div className="big-icon accent">
                <Icon path="M6 3h8l4 4v14H6zM14 3v4h4M9 13l2 2 4-4" />
              </div>
              <h2>{h.fullTitle}</h2>
              <p className="muted">{h.fullText}</p>
              <div className="chips">
                {h.tags.map((tag) => (
                  <span key={tag} className="chip">
                    {tag}
                  </span>
                ))}
              </div>
              <div className="big-actions">
                {next && !next.locked ? (
                  <StartTestButton versionId={next.id} label={`${next.title}: ${h.startNext}`} />
                ) : null}
                <a className="btn btn-secondary" href="#versions">
                  {h.chooseVersion}
                </a>
              </div>
            </article>
            <article className="big-card">
              <div className="big-icon">
                <Icon path="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8zM18 15l.8 2.2L21 18l-2.2.8L18 21l-.8-2.2L15 18l2.2-.8z" />
              </div>
              <h2>{h.practiceTitle}</h2>
              <p className="muted">{h.practiceText}</p>
              <div className="chips">
                <span className="chip">
                  {weakNames.length ? `${h.weakChip}: ${weakNames.join(", ")}` : dash.stats.variants > 0 ? h.noWeak : h.weakLater}
                </span>
              </div>
              <div className="big-actions">
                <Link className="btn" href={dash.weakest ? `/practice/${dash.weakest}` : "/practice"}>
                  {h.openPractice}
                </Link>
                <Link className="btn btn-secondary" href="/mistakes" data-testid="mistakes-link">
                  {h.mistakes} ({dash.mistakes})
                </Link>
              </div>
            </article>
          </div>

          <section className="card section" data-testid="progress-tiles">
            <h2 className="section-title">{h.progressTitle}</h2>
            <div className="tiles">
              <div className="tile">
                <span className="tile-label">{h.forecast}</span>
                <span className="tile-value">{dash.forecast ? `≈ ${dash.forecast.estimate}/50` : "—"}</span>
              </div>
              <div className="tile">
                <span className="tile-label">{h.solved}</span>
                <span className="tile-value">{dash.stats.solved}</span>
              </div>
              <div className="tile">
                <span className="tile-label">{h.average}</span>
                <span className="tile-value">{dash.stats.average === null ? "—" : `${dash.stats.average}%`}</span>
              </div>
              <div className="tile">
                <span className="tile-label">{h.variants}</span>
                <span className="tile-value">{dash.stats.variants}</span>
              </div>
              <div className="tile">
                <span className="tile-label">{h.streak}</span>
                <span className="tile-value" data-testid="streak">
                  {dash.stats.streak} <small>{h.days}</small>
                </span>
              </div>
            </div>
          </section>

          <section className="section">
            <h2 className="section-title">{h.topicsTitle}</h2>
            <p className="muted" style={{ marginTop: 0 }}>
              {h.topicsText}
            </p>
            {dash.topics.length === 0 ? (
              <p className="muted">{h.topicsEmpty}</p>
            ) : (
              <div className="topic-cards">
                {dash.topics.map((tp) => (
                  <article key={tp.topic} className="topic-card" data-testid={`home-topic-${tp.topic}`}>
                    <div className="topic-card-head">
                      <h3>{tp.name}</h3>
                      {tp.weak && <span className="weak-badge">{h.weakBadge}</span>}
                    </div>
                    <div className="bar-row">
                      <div
                        className="bar"
                        role="progressbar"
                        aria-label={tp.name}
                        aria-valuenow={tp.percent}
                        aria-valuemin={0}
                        aria-valuemax={100}
                      >
                        <div className="bar-fill" style={{ width: `${tp.percent}%` }} />
                      </div>
                      <span className="small mono">{tp.percent}%</span>
                    </div>
                    <p className="muted small" style={{ margin: 0 }}>
                      {tp.points}/{tp.max} · {tp.answered} {h.answered}
                    </p>
                    <Link className="btn btn-small btn-secondary" href={`/practice/${tp.topic}`}>
                      {h.train}
                    </Link>
                  </article>
                ))}
              </div>
            )}
          </section>

          <section className="card section">
            <div className="section-head">
              <h2 className="section-title">{h.recentTitle}</h2>
              <Link className="btn btn-small btn-secondary" href="/history">
                {h.allHistory}
              </Link>
            </div>
            {dash.recent.length === 0 ? (
              <p className="muted">{h.recentEmpty}</p>
            ) : (
              dash.recent.map((r) => (
                <div key={r.attemptId} className="recent-row">
                  <div>
                    <strong>{r.versionTitle}</strong>
                    <div className="muted small">{fmt(r.submittedAt)}</div>
                  </div>
                  <span className="recent-score">{r.percent}%</span>
                  <Link className="btn btn-small btn-secondary" href={`/results/${r.attemptId}`}>
                    {h.review}
                  </Link>
                </div>
              ))
            )}
          </section>
        </>
      )}

      {assignments.length > 0 && (
        <section className="section">
          <h2 className="section-title">{kk.join.assigned}</h2>
          <ul className="log">
            {assignments.map((a) => (
              <li key={a.id}>
                <a href={`#version-${a.version.number}`}>{a.version.title}</a> · {a.className}
                {a.dueAt && (
                  <span className="muted small">
                    {" "}
                    · {kk.teacher.dueAt}: {fmt(a.dueAt)}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="section" id="versions">
        <h2 className="section-title">{user ? h.allVersions : t.title}</h2>
        <p className="muted" style={{ marginTop: 0 }}>
          {t.subtitle}
        </p>
        {versions.length === 0 && <p>{t.empty}</p>}
        <div className="grid">
          {versions.map((v) => (
            <div key={v.id} id={`version-${v.number}`} className="card" data-testid={`version-${v.number}`}>
              <span className={`badge ${v.access === "premium" && !v.assigned ? "badge-amber" : ""}`}>
                {v.assigned ? kk.join.free : v.access === "free" ? t.free : t.premium}
              </span>
              <h3 style={{ margin: "10px 0 6px", fontSize: "1.25rem" }}>{v.title}</h3>
              <p className="muted" style={{ margin: "0 0 14px" }}>
                {v.itemCount} {t.items} · {v.timeLimitMin} {t.minutes} · {t.maxScore}: {v.maxScore}
              </p>
              {!user ? (
                <Link className="btn" href="/login?next=/">
                  {t.start}
                </Link>
              ) : v.locked ? (
                <Link className="btn btn-amber" href="/account/subscription?from=paywall">
                  🔒 {t.unlock}
                </Link>
              ) : (
                <StartTestButton versionId={v.id} />
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
