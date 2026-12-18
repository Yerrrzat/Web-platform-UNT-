import { kk } from "@/i18n/kk";
import type { TypeScore } from "@/modules/results/results";

const t = kk.results;

/** Points per UNT item type: single, context, matching, multiple (Results mock-up). */
export function TypeBreakdown({ types }: { types: TypeScore[] }) {
  return (
    <ul className="topic-list" data-testid="type-breakdown">
      {types.map((r) => (
        <li key={r.type} className="topic-row" data-testid={`type-${r.type}`}>
          <div className="topic-head">
            <span>
              {t.types[r.type]}
              <span className="type-sub muted small">
                {r.correct} / {r.count} {t.correctItems}
              </span>
            </span>
            <strong className="nowrap">
              {r.earned} / {r.max} <span className="muted">{t.points}</span>
            </strong>
          </div>
          <div className="bar" role="progressbar" aria-label={t.types[r.type]} aria-valuenow={r.percent} aria-valuemin={0} aria-valuemax={100}>
            <div className="bar-fill" style={{ width: `${r.percent}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
