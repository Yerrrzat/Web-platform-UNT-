/** Day streak and weak-topic badge: pure helpers for the student home page. */

/** Calendar day in Kazakhstan (UTC+5), as YYYY-MM-DD. */
export function kzDay(d: Date): string {
  return new Date(d.getTime() + 5 * 3600_000).toISOString().slice(0, 10);
}

/**
 * Days in a row with at least one finished test or practice answer, counting back from today.
 * If there is nothing today yet, the streak from yesterday still counts (the day is not over).
 */
export function streakDays(activity: Date[], now: Date): number {
  const days = new Set(activity.map(kzDay));
  const day = (offset: number) => kzDay(new Date(now.getTime() - offset * 86_400_000));
  let offset = days.has(day(0)) ? 0 : 1;
  let n = 0;
  while (days.has(day(offset))) {
    n += 1;
    offset += 1;
  }
  return n;
}

/** A topic is marked weak with enough answers and less than 55% of the points. */
export function isWeakTopic(s: { answered: number; percent: number }): boolean {
  return s.answered >= 5 && s.percent < 55;
}
