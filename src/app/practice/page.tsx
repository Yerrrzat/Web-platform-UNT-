import Link from "next/link";
import { ContentNote } from "@/components/ContentNote";
import { getDict, getLocale } from "@/i18n/server";
import { requireUser } from "@/modules/auth/session";
import { canPractice } from "@/modules/billing/access";
import { getAccessContext } from "@/modules/billing/service";
import { practiceTopics } from "@/modules/practice/service";

export const dynamic = "force-dynamic";

/** Practice by topic: choose a topic. */
export default async function PracticePage() {
  const dict = await getDict();
  const locale = await getLocale();
  const t = dict.practice;
  const user = await requireUser("/practice");
  const [topics, ctx] = await Promise.all([practiceTopics(user.id, locale), getAccessContext(user)]);
  const allowed = canPractice(ctx);
  return (
    <>
      <h1>{t.title}</h1>
      <p className="muted">{t.intro}</p>
      <ContentNote />
      {!allowed && (
        <div className="notice paywall-notice">
          {t.paywall}{" "}
          <Link className="btn btn-amber btn-small" href="/account/subscription?from=practice">
            {t.paywallCta}
          </Link>
        </div>
      )}
      <div className="grid">
        {topics.map((topic) => (
          <div key={topic.code} className="card" data-testid={`topic-${topic.code}`}>
            <h2 style={{ margin: "0 0 6px", fontSize: "1.1rem" }}>{topic.name}</h2>
            <p className="muted small" style={{ margin: "0 0 8px" }}>
              {topic.items} {t.items(topic.items)}
            </p>
            {topic.stat ? (
              <div className="bar-row">
                <div className="bar">
                  <div className="bar-fill" style={{ width: `${topic.stat.percent}%` }} />
                </div>
                <span className="small">{topic.stat.percent}%</span>
              </div>
            ) : (
              <p className="muted small" style={{ margin: 0 }}>
                {t.yourResult}: {t.notYet}
              </p>
            )}
            <div style={{ marginTop: 12 }}>
              {allowed ? (
                <Link className="btn btn-small" href={`/practice/${topic.code}`}>
                  {t.start}
                </Link>
              ) : (
                <span className="muted small">🔒</span>
              )}
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
