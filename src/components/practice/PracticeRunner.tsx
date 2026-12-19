"use client";

import Link from "next/link";
import { useState } from "react";
import { useDict } from "@/i18n/client";
import { CodePanel } from "@/components/code/CodePanel";
import { questionCode } from "@/modules/code/panel";
import { checkAction, nextItemAction } from "@/modules/practice/actions";
import type { CheckResult, PracticeItem, PracticeMode } from "@/modules/practice/service";
import type { TopicProgress as Progress } from "@/modules/practice/rules";
import { CheckedItem, isAnswered, type Response } from "./CheckedItem";
import { TopicProgress } from "./TopicProgress";

/** Practice by topic or mistakes review: one item at a time, checked at once. */
export function PracticeRunner({
  mode,
  first,
  backHref,
  startProgress = null,
}: {
  mode: PracticeMode;
  first: PracticeItem | null;
  backHref: string;
  /** Progress in the topic before this session; mistakes review has none. */
  startProgress?: (Progress & { total: number }) | null;
}) {
  const dict = useDict();
  const t = dict.practice;
  const [item, setItem] = useState<PracticeItem | null>(first);
  const [seen, setSeen] = useState<string[]>(first ? [first.id] : []);
  const [value, setValue] = useState<Response>(null);
  const [result, setResult] = useState<CheckResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState(startProgress);
  const [stats, setStats] = useState({ done: 0, points: 0, max: 0 });

  async function check() {
    if (!item) return;
    setBusy(true);
    setError(null);
    const r = await checkAction(mode, item.id, value ?? {});
    setBusy(false);
    if ("error" in r) return setError(r.error === "subscription" ? t.paywall : t.loadError);
    setResult(r.result);
    if (r.progress) setProgress(r.progress);
    setStats((s) => ({ done: s.done + 1, points: s.points + r.result.points, max: s.max + r.result.maxPoints }));
  }

  async function next() {
    setBusy(true);
    setError(null);
    // in mistakes mode a solved item leaves the list by itself; skip only what was shown
    const r = await nextItemAction(mode, seen);
    setBusy(false);
    if ("error" in r) return setError(t.loadError);
    setItem(r.item);
    setValue(null);
    setResult(null);
    if (r.item) setSeen((s) => [...s, r.item!.id]);
  }

  return (
    <div>
      <CodePanel draftKey={`practice:${item?.id ?? "none"}`} questionCode={item ? questionCode(item.body) : null} />
      {progress && <TopicProgress {...progress} />}
      <p className="muted small" data-testid="practice-stats">
        {t.session}: {stats.done} {t.items(stats.done)} · {stats.points}/{stats.max} {t.points(stats.max)}
      </p>
      {!item ? (
        <div className="card section">
          <p>{mode.kind === "mistakes" ? dict.mistakes.done : t.noMore}</p>
          <Link className="btn" href={backHref}>
            {t.backToTopics}
          </Link>
        </div>
      ) : (
        <article className="card section" data-testid="practice-item">
          <p className="muted small" style={{ marginTop: 0 }}>
            {dict.version(item.versionNumber)}, {t.itemNumber(item.position)} · {item.topic} · {item.maxPoints} {t.points(item.maxPoints)}
          </p>
          <CheckedItem item={item} value={value} onChange={setValue} result={result} canReport />
          {error && <p className="field-error">{error}</p>}
          <div className="row-tight" style={{ marginTop: 14 }}>
            {!result ? (
              <button className="btn" disabled={busy || !isAnswered(value)} onClick={check}>
                {t.check}
              </button>
            ) : (
              <button className="btn" disabled={busy} onClick={next}>
                {t.next}
              </button>
            )}
            <Link className="btn btn-secondary" href={backHref}>
              {t.finish}
            </Link>
          </div>
        </article>
      )}
    </div>
  );
}
