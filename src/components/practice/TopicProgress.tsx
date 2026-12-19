"use client";

import { useDict } from "@/i18n/client";
import type { TopicProgress as Progress } from "@/modules/practice/rules";

/** How much of a topic is done: solved, with a mistake, not done yet. The numbers explain the colours. */
export function TopicProgress({ solved, mistakes, total }: Progress & { total: number }) {
  const t = useDict().practice;
  const left = Math.max(0, total - solved - mistakes);
  const width = (n: number) => ({ width: `${total ? (n / total) * 100 : 0}%` });
  return (
    <div className="topic-progress" data-testid="topic-progress">
      <div className="bar" aria-hidden>
        {solved > 0 && <div className="seg solved" style={width(solved)} />}
        {mistakes > 0 && <div className="seg mistakes" style={width(mistakes)} />}
      </div>
      <ul className="small">
        <li className="solved">
          {t.solved}: <strong>{solved}</strong>
        </li>
        <li className="mistakes">
          {t.withMistakes}: <strong>{mistakes}</strong>
        </li>
        <li className="left">
          {t.notDone}: <strong>{left}</strong>
        </li>
      </ul>
    </div>
  );
}
