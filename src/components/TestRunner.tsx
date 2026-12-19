"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useDict } from "@/i18n/client";
import type { ItemTypeName } from "@/modules/results/results";
import { AnswerInput } from "./AnswerInput";
import { ItemBody, type ItemBodyData, type OptionData } from "./ItemBody";

type Response = { choice?: string; choices?: string[]; pairs?: Record<string, string> } | null;

type PublicItem = {
  id: string;
  position: number;
  type: ItemTypeName;
  body: ItemBodyData;
  options: OptionData[];
  maxPoints: number;
};

type AttemptView = {
  attemptId: string;
  version: { id: string; number: number; title: string };
  status: "in_progress" | "submitted";
  score: number | null;
  maxScore: number;
  serverNow: string;
  deadlineAt: string;
  items: PublicItem[];
  answers: { itemId: string; response: Response; flagged: boolean }[];
};

type Pending = { itemId: string; response?: Response; flagged?: boolean };

function formatTime(total: number) {
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

function hasAnswer(r: Response | undefined) {
  if (!r) return false;
  if (r.choice) return true;
  if (r.choices && r.choices.length > 0) return true;
  if (r.pairs && Object.values(r.pairs).some(Boolean)) return true;
  return false;
}

/**
 * Timed test runner (FR-05):
 * - timer is based on the server deadline, so a reload does not reset it;
 * - every change is saved immediately; failed saves are retried (NFR-02);
 * - the test is submitted automatically when the time is over.
 */
export function TestRunner({ attemptId }: { attemptId: string }) {
  const dict = useDict();
  const router = useRouter();
  const [view, setView] = useState<AttemptView | null>(null);
  const [error, setError] = useState(false);
  const [current, setCurrent] = useState(0);
  const [answers, setAnswers] = useState<Record<string, Response>>({});
  const [flags, setFlags] = useState<Record<string, boolean>>({});
  const [remaining, setRemaining] = useState<number | null>(null);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "offline">("idle");
  const [finished, setFinished] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [timerShown, setTimerShown] = useState(true);

  const pending = useRef(new Map<string, Pending>());
  const clockOffset = useRef(0); // serverTime - clientTime
  const finishing = useRef(false);
  const flushing = useRef<Promise<boolean> | null>(null);

  const goToResults = useCallback(() => {
    setFinished(true);
    router.push(`/results/${attemptId}`);
  }, [attemptId, router]);

  const load = useCallback(async () => {
    const res = await fetch(`/api/attempts/${attemptId}`, { cache: "no-store" });
    if (res.status === 401) return router.push(`/login?next=/test/${attemptId}`);
    if (!res.ok) {
      setError(true);
      return;
    }
    const data: AttemptView = await res.json();
    clockOffset.current = new Date(data.serverNow).getTime() - Date.now();
    setView(data);
    setAnswers(Object.fromEntries(data.answers.map((a) => [a.itemId, a.response])));
    setFlags(Object.fromEntries(data.answers.map((a) => [a.itemId, a.flagged])));
    if (data.status === "submitted") goToResults();
  }, [attemptId, router, goToResults]);

  useEffect(() => {
    load();
  }, [load]);

  /**
   * Sends all unsaved changes one by one. Only one flush runs at a time,
   * so an older answer can never overwrite a newer one on the server.
   * Returns false if something could not be sent.
   */
  const flush = useCallback(async (): Promise<boolean> => {
    while (flushing.current) await flushing.current;
    if (pending.current.size === 0) return true;
    const run = (async () => {
      setSaveState("saving");
      while (pending.current.size > 0) {
        const [itemId, payload] = pending.current.entries().next().value as [string, Pending];
        try {
          const res = await fetch(`/api/attempts/${attemptId}/answers`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          });
          if (res.status === 409) {
            pending.current.clear(); // time is over or already submitted
            break;
          }
          // the server will never take this answer, so it must not hold back the others
          if (!res.ok && res.status !== 400) throw new Error(String(res.status));
          // keep the entry if the student changed the answer while it was being sent
          if (pending.current.get(itemId) === payload) pending.current.delete(itemId);
        } catch {
          setSaveState("offline");
          return false;
        }
      }
      setSaveState("saved");
      return true;
    })();
    flushing.current = run;
    try {
      return await run;
    } finally {
      flushing.current = null;
    }
  }, [attemptId]);

  // retry unsaved answers every 3 s and when the connection comes back
  useEffect(() => {
    const retry = () => {
      if (pending.current.size > 0) flush();
    };
    const timer = setInterval(retry, 3000);
    window.addEventListener("online", retry);
    return () => {
      clearInterval(timer);
      window.removeEventListener("online", retry);
    };
  }, [flush]);

  function queue(change: Pending) {
    const prev = pending.current.get(change.itemId) ?? { itemId: change.itemId };
    pending.current.set(change.itemId, { ...prev, ...change });
    flush();
  }

  const finish = useCallback(async () => {
    if (finishing.current) return;
    finishing.current = true;
    // submitting before every answer is saved would lose the rest
    const saved = await flush();
    const res = saved ? await fetch(`/api/attempts/${attemptId}/submit`, { method: "POST" }).catch(() => null) : null;
    if (!res?.ok) {
      finishing.current = false;
      setSaveState("offline");
      return;
    }
    goToResults();
  }, [attemptId, flush, goToResults]);

  // countdown from the server deadline
  useEffect(() => {
    if (!view || view.status === "submitted" || finished) return;
    const tick = () => {
      const now = Date.now() + clockOffset.current;
      const left = Math.max(0, Math.ceil((new Date(view.deadlineAt).getTime() - now) / 1000));
      setRemaining(left);
      if (left === 0) finish();
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [view, finished, finish]);

  if (error) return <p>{dict.test.loadError}</p>;
  if (!view || finished) return <p>{dict.test.loading}</p>;

  const item = view.items[current];
  const total = view.items.length;
  const answeredCount = view.items.filter((i) => hasAnswer(answers[i.id])).length;
  const flaggedCount = view.items.filter((i) => flags[i.id]).length;
  const low = remaining !== null && remaining < 300;

  return (
    <div className="runner-page">
      <div className="dock">
        <div className="dock-title">
          <div className="dock-eyebrow">{dict.version(view.version.number)}</div>
          <h1>
            {dict.test.item} {item.position} {dict.test.of} {total}
          </h1>
        </div>
        <div className="dock-stats">
          <svg className="ring" viewBox="0 0 36 36" aria-hidden="true">
            <circle cx="18" cy="18" r="15.5" fill="none" stroke="var(--line)" strokeWidth="4" />
            {answeredCount > 0 && (
              <circle
                cx="18"
                cy="18"
                r="15.5"
                fill="none"
                stroke="var(--accent)"
                strokeWidth="4"
                strokeLinecap="round"
                pathLength={100}
                strokeDasharray={`${(answeredCount / total) * 100} 100`}
                transform="rotate(-90 18 18)"
              />
            )}
          </svg>
          <span>
            {dict.test.answeredLabel}: <b>{answeredCount} / {total}</b>
          </span>
          <button
            type="button"
            className={`timer-chip mono ${low ? "low" : ""}`}
            aria-pressed={timerShown}
            aria-label={`${dict.test.timeLeft}. ${dict.test.showTimer}`}
            onClick={() => setTimerShown(!timerShown)}
            data-testid="timer"
          >
            {remaining === null ? "--:--" : timerShown || low ? formatTime(remaining) : "••:••"}
          </button>
        </div>
        <div className="dock-actions">
          <button type="button" className="btn btn-small" onClick={() => setConfirming(true)}>
            {dict.test.finish}
          </button>
        </div>
        <span role="status" aria-live="polite" className={`save-status ${saveState === "offline" ? "offline" : ""}`}>
          {saveState === "saving" && dict.test.saving}
          {saveState === "saved" && dict.test.saved}
          {saveState === "offline" && dict.test.offline}
        </span>
      </div>

      <div className="runner">
        <div className="runner-column">
          <section className="card runner-item">
            <div className="item-badges" data-testid="item-badges">
              <span className="badge">{dict.results.types[item.type]}</span>
              <span className="badge">
                {item.maxPoints} {dict.test.points(item.maxPoints)}
              </span>
            </div>
            <ItemBody body={item.body} />
            <AnswerInput
              type={item.type}
              body={item.body}
              options={item.options}
              value={answers[item.id] ?? null}
              onChange={(value) => {
                setAnswers((prev) => ({ ...prev, [item.id]: value }));
                queue({ itemId: item.id, response: value });
              }}
            />
          </section>

          <div className="row runner-nav">
            <button className="btn btn-secondary" disabled={current === 0} onClick={() => setCurrent(current - 1)}>
              {dict.test.prev}
            </button>
            <button className="btn" disabled={current === total - 1} onClick={() => setCurrent(current + 1)}>
              {dict.test.next}
            </button>
            <button
              className={`btn btn-secondary ${flags[item.id] ? "is-on" : ""}`}
              aria-pressed={Boolean(flags[item.id])}
              onClick={() => {
                const next = !flags[item.id];
                setFlags((prev) => ({ ...prev, [item.id]: next }));
                queue({ itemId: item.id, flagged: next });
              }}
            >
              {flags[item.id] ? dict.test.unflag : dict.test.flag}
            </button>
          </div>
        </div>

        <aside className="card navigator">
          <h2>{dict.test.items}</h2>
          <nav className="nav-grid" aria-label={dict.test.navLabel}>
            {view.items.map((i, idx) => (
              <button
                key={i.id}
                type="button"
                aria-current={idx === current ? "step" : undefined}
                className={[
                  "nav-cell",
                  hasAnswer(answers[i.id]) ? "answered" : "",
                  idx === current ? "current" : "",
                  flags[i.id] ? "flagged" : "",
                ].join(" ")}
                onClick={() => setCurrent(idx)}
              >
                {i.position}
              </button>
            ))}
          </nav>
          <ul className="legend">
            <li>
              <i className="answered" />
              {dict.test.legendAnswered}
            </li>
            <li>
              <i className="flagged" />
              {dict.test.legendFlagged}
            </li>
            <li>
              <i className="current" />
              {dict.test.legendCurrent}
            </li>
          </ul>
        </aside>
      </div>

      {confirming && (
        <div
          className="modal-backdrop"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="finish-title"
          onClick={(e) => e.target === e.currentTarget && setConfirming(false)}
          onKeyDown={(e) => e.key === "Escape" && setConfirming(false)}
        >
          <div className="modal">
            <h2 id="finish-title">{dict.test.finishTitle}</h2>
            <p className="muted">
              {dict.test.answeredLabel}: {answeredCount} / {total}. {dict.test.finishText}
            </p>
            {total - answeredCount > 0 && (
              <p className="modal-warn">
                {dict.test.unanswered}: {total - answeredCount}
              </p>
            )}
            {flaggedCount > 0 && (
              <p className="modal-warn">
                {dict.test.flaggedCount}: {flaggedCount}
              </p>
            )}
            <div className="modal-actions">
              <button type="button" className="btn btn-secondary" autoFocus onClick={() => setConfirming(false)}>
                {dict.test.stay}
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setConfirming(false);
                  finish();
                }}
              >
                {dict.test.confirm}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
