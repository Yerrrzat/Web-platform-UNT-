import { prisma } from "@/lib/db";
import { isSubscriptionActive } from "@/modules/billing/access";
import { withoutEmail } from "./csv";
import {
  activationRate,
  averageScorePercent,
  completionRate,
  conversionRate,
  dailyAverageScore,
  funnel,
  periodStart,
  scoreGrowth,
  studentRows,
  weeklyActive,
  type Period,
} from "./metrics";

/** Weeks in the "active students" chart, whatever the period. */
export const ACTIVE_WEEKS = 8;
/** The daily chart for "all time" shows the last 90 days. */
export const ALL_TIME_DAILY_DAYS = 90;

function fromDate(period: Period, now: Date): Date {
  return period === null ? new Date(0) : periodStart(now, period);
}

async function maxScores() {
  const rows = await prisma.item.groupBy({ by: ["versionId"], _sum: { maxPoints: true } });
  return new Map(rows.map((m) => [m.versionId, m._sum.maxPoints ?? 0]));
}

/** Data for the admin dashboard for the period (FR-17). */
export async function getDashboard(period: Period, now = new Date()) {
  const from = fromDate(period, now);
  const weeksFrom = periodStart(now, ACTIVE_WEEKS * 7);

  const [students, attempts, events, verified, recent, maxScore] = await Promise.all([
    prisma.user.findMany({
      where: { role: "student", createdAt: { gte: from } },
      select: { id: true, createdAt: true },
    }),
    prisma.attempt.findMany({
      where: { startedAt: { gte: from } },
      select: { userId: true, versionId: true, startedAt: true, submittedAt: true, score: true },
    }),
    prisma.event.findMany({
      where: { createdAt: { gte: from } },
      select: { name: true, userId: true, createdAt: true, props: true },
    }),
    prisma.user.findMany({ where: { emailVerifiedAt: { gte: from } }, select: { id: true } }),
    prisma.attempt.findMany({
      where: { startedAt: { gte: weeksFrom }, user: { role: "student" } },
      select: { userId: true, startedAt: true },
    }),
    maxScores(),
  ]);

  const rows = attempts.map((a) => ({ ...a, maxScore: maxScore.get(a.versionId) ?? 0 }));

  return {
    period,
    students: students.length,
    attempts: rows.length,
    submitted: rows.filter((a) => a.submittedAt).length,
    activation: activationRate(students, rows),
    completion: completionRate(rows),
    averageScore: averageScorePercent(rows),
    growth: scoreGrowth(rows),
    conversion: conversionRate(events),
    funnel: funnel(events, verified.map((u) => u.id)),
    daily: dailyAverageScore(rows, period ?? ALL_TIME_DAILY_DAYS, now),
    weekly: weeklyActive(recent, ACTIVE_WEEKS, now),
  };
}

/**
 * Pilot students of the period: registered in it, or started a test in it.
 * Pseudonymous rows, no names or emails (docs/09, personal data law).
 */
export async function getStudentTable(period: Period, now = new Date()) {
  const from = fromDate(period, now);
  const [all, attempts, maxScore] = await Promise.all([
    prisma.user.findMany({
      where: { role: "student" },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      select: {
        id: true,
        grade: true,
        createdAt: true,
        subscriptions: { select: { status: true, paidUntil: true } },
      },
    }),
    prisma.attempt.findMany({
      where: { startedAt: { gte: from }, user: { role: "student" } },
      select: { userId: true, versionId: true, startedAt: true, submittedAt: true, score: true },
    }),
    maxScores(),
  ]);

  const active = new Set(attempts.map((a) => a.userId));
  const shown = all.filter((u) => u.createdAt >= from || active.has(u.id));
  const subscribed = new Set(
    all.filter((u) => u.subscriptions.some((s) => isSubscriptionActive(s, now))).map((u) => u.id),
  );
  return studentRows(
    shown,
    all.map((u) => u.id),
    attempts.map((a) => ({ ...a, maxScore: maxScore.get(a.versionId) ?? 0 })),
    subscribed,
  );
}

/** All events of the period for CSV export (FR-16). User IDs are pseudonymous UUIDs; emails in old events are left out. */
export async function getEventsForExport(period: Period, now = new Date()) {
  const events = await prisma.event.findMany({
    where: { createdAt: { gte: fromDate(period, now) } },
    orderBy: { createdAt: "asc" },
  });
  return events.map((e) => ({ ...e, props: withoutEmail(e.props) }));
}
