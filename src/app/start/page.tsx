import Link from "next/link";
import { ContentNote } from "@/components/ContentNote";
import { StartPanel, type StartVersion } from "@/components/StartPanel";
import { getDict } from "@/i18n/server";
import { getCurrentUser } from "@/modules/auth/session";
import { getAccessContext } from "@/modules/billing/service";
import { bestScores, listPublishedVersions } from "@/modules/catalogue/catalogue";
import { getDashboard } from "@/modules/dashboard/service";

export const dynamic = "force-dynamic";

/** Before the start (drill "EntStart"): format, rules and one version picker (FR-03, FR-11). */
export default async function StartPage({ searchParams }: { searchParams: Promise<{ v?: string }> }) {
  const dict = await getDict();
  const t = dict.start;
  const { v } = await searchParams;
  const user = await getCurrentUser();
  const ctx = await getAccessContext(user);
  const [versions, best, dash] = await Promise.all([
    listPublishedVersions(ctx),
    user ? bestScores(user.id) : Promise.resolve({} as Record<string, number>),
    user ? getDashboard(user) : Promise.resolve(null),
  ]);

  const list: StartVersion[] = versions.map((x) => ({ ...x, best: best[x.id] ?? null }));
  // ?v=7 from a link (teacher assignment, home), otherwise the recommended next one, otherwise the first that opens
  const byNumber = v ? list.find((x) => String(x.number) === v) : undefined;
  const initial = byNumber ?? list.find((x) => x.id === dash?.nextVersionId) ?? list.find((x) => !x.locked) ?? list[0];

  return (
    <div className="start-page">
      <header className="page-head">
        <span className="eyebrow">{t.eyebrow}</span>
        <h1>
          {t.titleA} <span className="accent">{t.titleB}</span>
        </h1>
        <p>{t.lead}</p>
      </header>

      <ContentNote />

      <StartPanel versions={list} initialId={initial?.id ?? null} signedIn={Boolean(user)} />

      <section className="card section">
        <h2 className="section-title">{t.formatTitle}</h2>
        {t.formats.map((f) => (
          <div key={f.range} className="format-row">
            <span className="format-range mono">{f.range}</span>
            <span>
              <strong className="format-title">{f.title}</strong>
              <span className="muted">{f.text}</span>
            </span>
          </div>
        ))}
      </section>

      <section className="card section">
        <h2 className="section-title">{t.rulesTitle}</h2>
        <ul className="rules">
          {t.rules.map((r) => (
            <li key={r}>
              <span className="rule-mark" aria-hidden="true">
                ✓
              </span>
              <span>{r}</span>
            </li>
          ))}
        </ul>
      </section>

      <div className="row">
        <Link className="btn btn-secondary" href="/">
          {t.back}
        </Link>
      </div>
    </div>
  );
}
