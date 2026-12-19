"use client";

import Link from "next/link";
import { useState } from "react";
import type { Dictionary } from "@/i18n";
import { useDict } from "@/i18n/client";
import { StartTestButton } from "./StartTestButton";

export type StartVersion = {
  id: string;
  number: number;
  title: string;
  access: "free" | "premium";
  locked: boolean;
  assigned: boolean;
  itemCount: number;
  timeLimitMin: number;
  maxScore: number;
  best: number | null;
};

function optionLabel(v: StartVersion, dict: Dictionary) {
  const t = dict.start;
  const tags = [v.assigned ? t.assignedTag : v.locked ? `🔒 ${t.lockedTag}` : v.access === "free" ? t.freeTag : null];
  if (v.best !== null) tags.push(`✓ ${v.best}/${v.maxScore}`);
  return [dict.version(v.number), ...tags.filter(Boolean)].join(" · ");
}

/** "Before the start" (drill): one list of versions and one button instead of a card per version. */
export function StartPanel({ versions, initialId, signedIn }: { versions: StartVersion[]; initialId: string | null; signedIn: boolean }) {
  const dict = useDict();
  const t = dict.start;
  const [id, setId] = useState(initialId ?? versions[0]?.id ?? "");
  const chosen = versions.find((v) => v.id === id) ?? versions[0];

  if (!chosen) return <p className="muted">{dict.catalogue.empty}</p>;

  return (
    <>
      <section className="tiles start-tiles">
        <div className="tile tile-card">
          <span className="tile-label">{t.items}</span>
          <span className="tile-value">{chosen.itemCount}</span>
        </div>
        <div className="tile tile-card">
          <span className="tile-label">{t.time}</span>
          <span className="tile-value">
            {chosen.timeLimitMin} <small>{t.min}</small>
          </span>
        </div>
        <div className="tile tile-card">
          <span className="tile-label">{t.maxScore}</span>
          <span className="tile-value">{chosen.maxScore}</span>
        </div>
        <div className="tile tile-card">
          <span className="tile-label">{t.types}</span>
          <span className="tile-value">4</span>
        </div>
      </section>

      <section className="card start-choose" data-testid="start-panel">
        <h2 className="section-title">{t.chooseTitle}</h2>
        <div className="start-row">
          <select
            className="select"
            aria-label={t.choose}
            data-testid="version-select"
            value={chosen.id}
            onChange={(e) => setId(e.target.value)}
          >
            {versions.map((v) => (
              <option key={v.id} value={v.id} data-number={v.number}>
                {optionLabel(v, dict)}
              </option>
            ))}
          </select>
          {!signedIn ? (
            <Link className="btn" href="/login?next=/start">
              {t.loginToStart}
            </Link>
          ) : chosen.locked ? (
            <Link className="btn btn-accent" href="/account/subscription?from=paywall">
              🔒 {dict.catalogue.unlock}
            </Link>
          ) : (
            <StartTestButton key={chosen.id} versionId={chosen.id} />
          )}
        </div>
        <p className="muted small" style={{ margin: 0 }} data-testid="start-note">
          {chosen.locked && signedIn ? t.lockedNote : chosen.best !== null ? `${t.best}: ${chosen.best} / ${chosen.maxScore}` : t.notTaken}
        </p>
      </section>
    </>
  );
}
