"use client";

import Link from "next/link";
import { useState } from "react";
import { useDict } from "@/i18n/client";
import { demoCheckAction, demoEventAction } from "@/modules/practice/actions";
import type { CheckResult } from "@/modules/practice/service";
import type { DemoItem } from "@/modules/demo/demo";
import { CheckedItem, isAnswered, type Response } from "./CheckedItem";

/** FR-04: 5 items without registration, then the result and a sign-up offer. */
export function DemoRunner({ items }: { items: DemoItem[] }) {
  const dict = useDict();
  const t = dict.demo;
  const p = dict.practice;
  const [index, setIndex] = useState(0);
  const [value, setValue] = useState<Response>(null);
  const [result, setResult] = useState<CheckResult | null>(null);
  const [score, setScore] = useState({ points: 0, max: 0 });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const done = index >= items.length;
  const item = items[index];

  async function check() {
    setBusy(true);
    setError(false);
    if (index === 0) void demoEventAction("start");
    const r = await demoCheckAction(item.id, value ?? {});
    setBusy(false);
    if ("error" in r) return setError(true);
    setResult(r.result);
    setScore((s) => ({ points: s.points + r.result.points, max: s.max + r.result.maxPoints }));
  }

  function next() {
    const last = index + 1 >= items.length;
    if (last) void demoEventAction("finish", score.points);
    setIndex(index + 1);
    setValue(null);
    setResult(null);
  }

  if (done) {
    return (
      <div className="card section" data-testid="demo-done">
        <h2 style={{ marginTop: 0 }}>{t.done}</h2>
        <p className="score-big">
          {t.score}: {score.points} / {score.max}
        </p>
        <h3>{t.signupTitle}</h3>
        <p className="muted">{t.signupText}</p>
        <Link className="btn" href="/register">
          {t.signup}
        </Link>
      </div>
    );
  }

  return (
    <article className="card section" data-testid="demo-item">
      <p className="muted small" style={{ marginTop: 0 }}>
        {index + 1} / {items.length} · {item.topic}
      </p>
      <CheckedItem item={item} value={value} onChange={setValue} result={result} canReport={false} />
      {error && <p className="field-error">{p.loadError}</p>}
      <div className="row-tight" style={{ marginTop: 14 }}>
        {!result ? (
          <button className="btn" disabled={busy || !isAnswered(value)} onClick={check}>
            {p.check}
          </button>
        ) : (
          <button className="btn" onClick={next}>
            {index + 1 >= items.length ? p.finish : p.next}
          </button>
        )}
      </div>
    </article>
  );
}
