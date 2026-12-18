import type { TopicStat } from "@/modules/practice/rules";

/** Score forecast and study recommendations from the student's history. Pure functions. */

export const MAX_SCORE = 50;

export type ScorePoint = { score: number; max: number; at: Date };

export type Forecast = {
  /** expected UNT informatics score now, out of 50 */
  estimate: number;
  low: number;
  high: number;
  trend: "up" | "down" | "flat";
  basedOn: number;
};

/**
 * Weighted mean of the last 3 full tests (newest counts most), scaled to 50.
 * The range widens when there are few tests or the results jump around.
 * null if the student has not finished a test yet.
 */
export function forecastScore(points: ScorePoint[]): Forecast | null {
  const valid = points.filter((p) => p.max > 0).sort((a, b) => a.at.getTime() - b.at.getTime());
  if (valid.length === 0) return null;
  const scaled = valid.map((p) => (p.score / p.max) * MAX_SCORE);
  const last = scaled.slice(-3);
  const weights = last.map((_, i) => i + 1);
  const estimate = last.reduce((s, v, i) => s + v * weights[i], 0) / weights.reduce((a, b) => a + b, 0);
  const spread = last.length > 1 ? Math.max(...last) - Math.min(...last) : 0;
  const margin = Math.max(2, Math.round(spread / 2 + (last.length < 3 ? 6 / last.length : 1)));
  let trend: Forecast["trend"] = "flat";
  if (scaled.length >= 2) {
    const diff = scaled[scaled.length - 1] - scaled[scaled.length - 2];
    trend = diff >= 2 ? "up" : diff <= -2 ? "down" : "flat";
  }
  const rounded = Math.round(estimate);
  return {
    estimate: rounded,
    low: Math.max(0, rounded - margin),
    high: Math.min(MAX_SCORE, rounded + margin),
    trend,
    basedOn: valid.length,
  };
}

/** Topics to work on: lowest share of points first, only where there is enough data. */
export function weakTopics(stats: TopicStat[], minAnswered = 3, limit = 3): TopicStat[] {
  return stats
    .filter((s) => s.answered >= minAnswered && s.percent < 80)
    .sort((a, b) => a.percent - b.percent || b.answered - a.answered)
    .slice(0, limit);
}

export type Recommendation =
  | { kind: "first_test"; versionNumber: number }
  | { kind: "practice_topic"; topic: string; percent: number }
  | { kind: "mistakes"; count: number }
  | { kind: "next_test"; versionNumber: number };

/** What to do next, most useful first (at most 4). */
export function recommendations(input: {
  testsDone: number;
  weak: TopicStat[];
  mistakes: number;
  nextVersionNumber: number | null;
}): Recommendation[] {
  const out: Recommendation[] = [];
  if (input.testsDone === 0 && input.nextVersionNumber !== null) {
    return [{ kind: "first_test", versionNumber: input.nextVersionNumber }];
  }
  for (const w of input.weak.slice(0, 2)) out.push({ kind: "practice_topic", topic: w.topic, percent: w.percent });
  if (input.mistakes > 0) out.push({ kind: "mistakes", count: input.mistakes });
  if (input.nextVersionNumber !== null) out.push({ kind: "next_test", versionNumber: input.nextVersionNumber });
  return out.slice(0, 4);
}
