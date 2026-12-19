import { DEFAULT_LOCALE, type Locale } from "@/i18n/locale";
import { prisma } from "@/lib/db";
import { gradedAnswers } from "@/modules/practice/service";
import { getProgress } from "@/modules/progress/service";
import { isWeakTopic, streakDays } from "@/modules/progress/streak";
import { getAttemptHistory } from "@/modules/results/queries";

/** Everything the student home page shows, in one call. */
export async function getDashboard(user: { id: string; role: "student" | "teacher" | "admin" }, locale: Locale = DEFAULT_LOCALE, now = new Date()) {
  const [progress, history, answers, open, practiceDays] = await Promise.all([
    getProgress(user, locale),
    getAttemptHistory(user.id),
    gradedAnswers(user.id),
    prisma.attempt.findMany({
      where: { userId: user.id, submittedAt: null, deadlineAt: { gt: now } },
      orderBy: { startedAt: "desc" },
      take: 3,
      include: { version: { select: { number: true } }, _count: { select: { answers: true } } },
    }),
    prisma.practiceAnswer.findMany({ where: { userId: user.id }, select: { createdAt: true } }),
  ]);

  const average = history.length ? Math.round(history.reduce((s, h) => s + h.percent, 0) / history.length) : null;
  const activity = [...history.map((h) => h.submittedAt), ...practiceDays.map((p) => p.createdAt)];

  return {
    forecast: progress.forecast,
    mistakes: progress.mistakes,
    nextVersionId: progress.nextVersionId,
    stats: {
      solved: answers.filter((a) => a.points >= a.maxPoints).length,
      average,
      variants: history.length,
      streak: streakDays(activity, now),
    },
    topics: progress.stats
      .map((s) => ({ ...s, weak: isWeakTopic(s) }))
      .sort((a, b) => Number(b.weak) - Number(a.weak) || a.percent - b.percent),
    weakest: progress.weak[0]?.topic ?? null,
    open: open.map((a) => ({
      attemptId: a.id,
      versionNumber: a.version.number,
      startedAt: a.startedAt,
      deadlineAt: a.deadlineAt,
      answered: a._count.answers,
    })),
    recent: [...history].reverse().slice(0, 3),
  };
}
