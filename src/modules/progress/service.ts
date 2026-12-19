import { DEFAULT_LOCALE, type Locale } from "@/i18n/locale";
import { prisma } from "@/lib/db";
import { canOpen } from "@/modules/billing/access";
import { getAccessContext } from "@/modules/billing/service";
import { topicName } from "@/modules/content/topics";
import { mistakeItemIds, topicStats } from "@/modules/practice/rules";
import { gradedAnswers } from "@/modules/practice/service";
import { forecastScore, recommendations, weakTopics } from "./forecast";

/** Everything for the progress page: forecast, topics, mistakes and what to do next. */
export async function getProgress(user: { id: string; role: "student" | "teacher" | "admin" }, locale: Locale = DEFAULT_LOCALE) {
  const [attempts, answers, versions, ctx] = await Promise.all([
    prisma.attempt.findMany({
      where: { userId: user.id, submittedAt: { not: null } },
      select: { versionId: true, score: true, submittedAt: true, version: { select: { items: { select: { maxPoints: true } } } } },
    }),
    gradedAnswers(user.id),
    prisma.testVersion.findMany({ where: { status: "published" }, orderBy: { number: "asc" }, select: { id: true, number: true, access: true } }),
    getAccessContext(user),
  ]);

  const forecast = forecastScore(
    attempts.map((a) => ({ score: a.score ?? 0, max: a.version.items.reduce((s, i) => s + i.maxPoints, 0), at: a.submittedAt! })),
  );
  const stats = topicStats(answers.filter((a) => a.topic).map((a) => ({ topic: a.topic!, points: a.points, maxPoints: a.maxPoints })))
    .map((s) => ({ ...s, name: topicName({ code: s.topic }, locale) }))
    .sort((a, b) => a.percent - b.percent);
  const weak = weakTopics(stats).map((w) => ({ ...w, name: topicName({ code: w.topic }, locale) }));
  const mistakes = mistakeItemIds(answers).length;
  const done = new Set(attempts.map((a) => a.versionId));
  const next = versions.find((v) => !done.has(v.id) && canOpen(v, ctx)) ?? null;
  const recs = recommendations({ testsDone: attempts.length, weak, mistakes, nextVersionNumber: next?.number ?? null });

  return { forecast, stats, weak, mistakes, recs, nextVersionId: next?.id ?? null, testsDone: attempts.length };
}
