/** Practice mode and mistakes review: pure rules, no database. */

/** One graded answer of the student: from a submitted test or from practice. */
export type GradedAnswer = { itemId: string; points: number; maxPoints: number; at: Date };

/** The latest answer to each item. */
function latestAnswers<T extends GradedAnswer>(answers: T[]): T[] {
  const latest = new Map<string, T>();
  for (const a of answers) {
    const prev = latest.get(a.itemId);
    if (!prev || a.at.getTime() >= prev.at.getTime()) latest.set(a.itemId, a);
  }
  return [...latest.values()];
}

/**
 * Items whose LATEST answer was not fully correct. Solving an item correctly in practice
 * removes it from the list; getting it wrong again puts it back.
 */
export function mistakeItemIds(answers: GradedAnswer[]): string[] {
  return latestAnswers(answers)
    .filter((a) => a.points < a.maxPoints)
    .sort((a, b) => b.at.getTime() - a.at.getTime())
    .map((a) => a.itemId);
}

export type TopicProgress = { solved: number; mistakes: number };

/**
 * How many different items of each topic are solved. Like the mistakes list, it looks at the latest answer
 * to an item, so answering the same item many times does not move the bar.
 */
export function topicProgress(answers: (GradedAnswer & { topic: string | null })[]): Map<string, TopicProgress> {
  const by = new Map<string, TopicProgress>();
  for (const a of latestAnswers(answers)) {
    if (!a.topic) continue;
    const p = by.get(a.topic) ?? { solved: 0, mistakes: 0 };
    if (a.points < a.maxPoints) p.mistakes += 1;
    else p.solved += 1;
    by.set(a.topic, p);
  }
  return by;
}

/**
 * Next practice item: first the ones the student has never answered, then the ones answered longest ago.
 * `random` is injectable for tests.
 */
export function pickNextItem(
  candidateIds: string[],
  lastAnsweredAt: ReadonlyMap<string, Date>,
  skip: ReadonlySet<string> = new Set(),
  random: () => number = Math.random,
): string | null {
  const pool = candidateIds.filter((id) => !skip.has(id));
  if (pool.length === 0) return null;
  const fresh = pool.filter((id) => !lastAnsweredAt.has(id));
  if (fresh.length > 0) return fresh[Math.floor(random() * fresh.length)];
  return [...pool].sort((a, b) => lastAnsweredAt.get(a)!.getTime() - lastAnsweredAt.get(b)!.getTime())[0];
}

export type TopicAnswer = { topic: string; points: number; maxPoints: number };

export type TopicStat = { topic: string; answered: number; points: number; max: number; percent: number };

/** Share of points per topic over all graded answers. */
export function topicStats(answers: TopicAnswer[]): TopicStat[] {
  const by = new Map<string, TopicStat>();
  for (const a of answers) {
    const s = by.get(a.topic) ?? { topic: a.topic, answered: 0, points: 0, max: 0, percent: 0 };
    s.answered += 1;
    s.points += a.points;
    s.max += a.maxPoints;
    by.set(a.topic, s);
  }
  return [...by.values()].map((s) => ({ ...s, percent: s.max ? Math.round((s.points / s.max) * 100) : 0 }));
}
