import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { submitAttempt } from "./service";

/** A student who finishes exactly on time goes first. */
const WAIT_MS = 60_000;

/**
 * Submits attempts whose time is over although the student never came back, so they appear in the history.
 * An attempt without any answer is left alone: opening a test and leaving must not count as a zero.
 */
export async function closeExpiredAttempts(now = new Date(), limit = 100): Promise<number> {
  const expired = await prisma.attempt.findMany({
    where: {
      submittedAt: null,
      deadlineAt: { lt: new Date(now.getTime() - WAIT_MS) },
      answers: { some: { response: { not: Prisma.AnyNull } } },
    },
    select: { id: true, userId: true },
    orderBy: { deadlineAt: "asc" },
    take: limit,
  });
  let closed = 0;
  for (const a of expired) {
    try {
      if (!(await submitAttempt(a.id, a.userId, now)).alreadySubmitted) closed++;
    } catch (e) {
      console.error(`closing expired attempt ${a.id} failed`, e);
    }
  }
  return closed;
}

/** Closes overdue attempts every minute while the server runs. */
export function startClosingExpiredAttempts() {
  if (process.env.NEXT_PHASE === "phase-production-build") return;
  let running = false;
  const tick = async () => {
    if (running) return;
    running = true;
    try {
      await closeExpiredAttempts();
    } catch (e) {
      console.error("closing expired attempts failed", e);
    } finally {
      running = false;
    }
  };
  setInterval(tick, 60_000).unref();
}
