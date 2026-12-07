import Link from "next/link";
import { ResendVerificationForm } from "@/components/forms/ResendVerificationForm";
import { StartTestButton } from "@/components/StartTestButton";
import { kk } from "@/i18n/kk";
import { getCurrentUser } from "@/modules/auth/session";
import { getAccessContext } from "@/modules/billing/service";
import { listPublishedVersions } from "@/modules/catalogue/catalogue";
import { studentClasses } from "@/modules/classes/service";
import { forecastScore } from "@/modules/progress/forecast";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

const t = kk.catalogue;

async function levelOf(userId: string) {
  const attempts = await prisma.attempt.findMany({
    where: { userId, submittedAt: { not: null } },
    select: { score: true, submittedAt: true, version: { select: { items: { select: { maxPoints: true } } } } },
  });
  return forecastScore(attempts.map((a) => ({ score: a.score ?? 0, max: a.version.items.reduce((s, i) => s + i.maxPoints, 0), at: a.submittedAt! })));
}

export default async function CataloguePage({ searchParams }: { searchParams: Promise<{ passwordReset?: string }> }) {
  const { passwordReset } = await searchParams;
  const user = await getCurrentUser();
  const ctx = await getAccessContext(user);
  const [versions, classes, level] = await Promise.all([
    listPublishedVersions(ctx),
    user?.role === "student" ? studentClasses(user.id) : Promise.resolve([]),
    user ? levelOf(user.id) : Promise.resolve(null),
  ]);
  const assignments = classes.flatMap((c) =>
    c.assignments.filter((a) => a.version.status === "published").map((a) => ({ ...a, className: c.name })),
  );

  return (
    <>
      <h1>{t.title}</h1>
      <p className="muted">{t.subtitle}</p>
      {passwordReset && <div className="success">{kk.auth.passwordResetDone}</div>}
      {user && !user.emailVerifiedAt && <ResendVerificationForm />}

      {!user && (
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
      )}

      {user && level && (
        <section className="card section demo-cta" data-testid="level-card">
          <div>
            <h2 style={{ margin: "0 0 4px", fontSize: "1.15rem" }}>
              {kk.progress.home}: ≈ {level.estimate} / 50
            </h2>
            <p className="muted" style={{ margin: 0 }}>
              {kk.progress.range}: {level.low}–{level.high} · {kk.progress.trend[level.trend]}
            </p>
          </div>
          <Link className="btn btn-secondary" href="/progress">
            {kk.progress.homeLink}
          </Link>
        </section>
      )}

      {assignments.length > 0 && (
        <section className="section">
          <h2>{kk.join.assigned}</h2>
          <ul className="log">
            {assignments.map((a) => (
              <li key={a.id}>
                <a href={`#version-${a.version.number}`}>{a.version.title}</a> · {a.className}
                {a.dueAt && (
                  <span className="muted small">
                    {" "}
                    · {kk.teacher.dueAt}: {a.dueAt.toLocaleDateString("ru-RU", { timeZone: "Asia/Almaty" })}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {versions.length === 0 && <p>{t.empty}</p>}
      <div className="grid">
        {versions.map((v) => (
          <div key={v.id} id={`version-${v.number}`} className="card" data-testid={`version-${v.number}`}>
            <span className={`badge ${v.access === "premium" && !v.assigned ? "badge-amber" : ""}`}>
              {v.assigned ? kk.join.free : v.access === "free" ? t.free : t.premium}
            </span>
            <h2 style={{ margin: "10px 0 6px" }}>{v.title}</h2>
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
    </>
  );
}
