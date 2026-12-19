import Link from "next/link";
import { CodePanel, RunQuestionButton } from "@/components/code/CodePanel";
import { ReportButton } from "@/components/practice/ReportButton";
import { questionCode } from "@/modules/code/panel";
import { ItemBody, type ItemBodyData } from "@/components/ItemBody";
import { ResultFilter } from "@/components/ResultFilter";
import { TopicBreakdown } from "@/components/TopicBreakdown";
import { TypeBreakdown } from "@/components/TypeBreakdown";
import { getDict, getLocale } from "@/i18n/server";
import { requireUser } from "@/modules/auth/session";
import { getAttemptResult } from "@/modules/results/queries";
import { formatDuration } from "@/modules/results/results";

export const dynamic = "force-dynamic";

export default async function ResultsPage({ params }: { params: Promise<{ attemptId: string }> }) {
  const dict = await getDict();
  const locale = await getLocale();
  const t = dict.results;
  const { attemptId } = await params;
  const user = await requireUser(`/results/${attemptId}`);
  const result = await getAttemptResult(attemptId, user.id, locale);

  if (!result) return <p>{t.notFound}</p>;
  if (result.status === "in_progress") {
    return (
      <div className="card">
        <p>{t.notFinished}</p>
        <Link className="btn" href={`/test/${attemptId}`}>
          {t.continueTest}
        </Link>
      </div>
    );
  }

  const weakest = result.topics.find((x) => x.weakest);
  const wrong = result.items.filter((i) => i.status === "wrong" || i.status === "partial").length;
  const blank = result.items.filter((i) => i.status === "empty").length;

  return (
    <div className="results-page">
      <CodePanel draftKey={`review:${result.attemptId ?? "attempt"}`} />
      <header className="page-head">
        <h1>{t.title}</h1>
        <p>{dict.version(result.versionNumber)}</p>
      </header>

      <section className="tiles">
        <div className="tile tile-card">
          <span className="tile-label">{t.score}</span>
          <span className="tile-value" data-testid="result-score">
            {result.score} / {result.max}
          </span>
        </div>
        <div className="tile tile-card">
          <span className="tile-label">{t.percent}</span>
          <span className="tile-value">{result.percent}%</span>
        </div>
        <div className="tile tile-card">
          <span className="tile-label">{t.wrongBlank}</span>
          <span className="tile-value">
            {wrong} / {blank}
          </span>
        </div>
        <div className="tile tile-card">
          <span className="tile-label">{t.time}</span>
          <span className="tile-value" data-testid="result-time">
            {formatDuration(result.timeSpent)}
          </span>
          <span className="muted small">
            {t.timeOf(result.timeLimitMin)}
          </span>
        </div>
        {weakest && (
          <div className="tile tile-card tile-wide">
            <span className="tile-label">{t.weakest}</span>
            <strong className="tile-text">{weakest.name}</strong>
            <span className="muted small">{t.weakestHint}</span>
          </div>
        )}
      </section>

      <div className="results-pair">
        <section className="section card">
          <h2 className="section-title">{t.typesTitle}</h2>
          <TypeBreakdown types={result.types} />
        </section>
        <section className="section card">
          <h2 className="section-title">{t.topicsTitle}</h2>
          <TopicBreakdown topics={result.topics} />
        </section>
      </div>

      <section className="section">
        <h2 className="section-title">{t.itemsTitle}</h2>
        <ResultFilter>
          {result.items.map((item) => (
            <article key={item.itemId} className={`card result-item ${item.status}`}>
              <div className="runner-top">
                <strong>
                  {t.item} {item.position} · {item.points}/{item.maxPoints} {t.points(item.maxPoints)}
                </strong>
                <span className={`status ${item.status}`}>{t.status[item.status]}</span>
              </div>
              <ItemBody body={item.body as ItemBodyData} />
              <div className="answer-grid">
                <span className="muted">{t.yourAnswer}</span>
                <span className="mono" lang="kk">{item.yourAnswer}</span>
                <span className="muted">{t.correctAnswer}</span>
                <strong className="mono" lang="kk">{item.correctAnswer}</strong>
              </div>
              <div className="explanation">
                <span className="muted small">{t.explanation}</span>
                <p lang="kk">{item.explanation}</p>
              </div>
              <div className="row-tight" style={{ gap: 16 }}>
                {questionCode(item.body) && <RunQuestionButton code={questionCode(item.body)!} draftKey={`review:${item.itemId}`} />}
                <ReportButton itemId={item.itemId} />
              </div>
            </article>
          ))}
        </ResultFilter>
      </section>

      <div className="row">
        <Link className="btn" href="/start">
          {t.again}
        </Link>
        <Link className="btn btn-secondary" href="/history">
          {t.toHistory}
        </Link>
      </div>
    </div>
  );
}
