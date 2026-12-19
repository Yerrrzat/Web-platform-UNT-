import type { Prisma } from "@prisma/client";
import { DEFAULT_LOCALE, type Locale } from "@/i18n/locale";
import { prisma } from "@/lib/db";
import { canPractice } from "@/modules/billing/access";
import { getAccessContext } from "@/modules/billing/service";
import { TOPICS, topicName } from "@/modules/content/topics";
import { formatKey } from "@/modules/results/results";
import { scoreItem, type AnswerKey, type ItemType } from "@/modules/scoring";
import { toPublicItem, type PublicItem } from "@/modules/session/rules";
import { parseResponse, SessionError } from "@/modules/session/service";
import { mistakeItemIds, pickNextItem, topicProgress, type GradedAnswer, type TopicProgress } from "./rules";

/** Practice by topic and mistakes review (instant check with explanation). */

export type PracticeMode = { kind: "topic"; topic: string } | { kind: "mistakes" };

type Option = { id: string; text: string };

function hasResponse(r: unknown): boolean {
  if (!r || typeof r !== "object") return false;
  const x = r as { choice?: string; choices?: string[]; pairs?: Record<string, string> };
  return Boolean(x.choice || x.choices?.length || (x.pairs && Object.values(x.pairs).some(Boolean)));
}

/** Every graded answer of the student: answered items of submitted tests and practice answers. */
export async function gradedAnswers(userId: string): Promise<(GradedAnswer & { topic: string | null; published: boolean })[]> {
  const [fromTests, fromPractice] = await Promise.all([
    prisma.answer.findMany({
      where: { attempt: { userId, submittedAt: { not: null } }, points: { not: null } },
      select: {
        itemId: true,
        points: true,
        response: true,
        attempt: { select: { submittedAt: true } },
        item: { select: { maxPoints: true, version: { select: { status: true } }, topics: { select: { topic: { select: { code: true } } }, take: 1 } } },
      },
    }),
    prisma.practiceAnswer.findMany({
      where: { userId },
      select: {
        itemId: true,
        points: true,
        maxPoints: true,
        createdAt: true,
        item: { select: { version: { select: { status: true } }, topics: { select: { topic: { select: { code: true } } }, take: 1 } } },
      },
    }),
  ]);
  return [
    ...fromTests
      .filter((a) => hasResponse(a.response))
      .map((a) => ({
        itemId: a.itemId,
        points: a.points ?? 0,
        maxPoints: a.item.maxPoints,
        at: a.attempt.submittedAt!,
        published: a.item.version.status === "published",
        topic: a.item.topics[0]?.topic.code ?? null,
      })),
    ...fromPractice.map((a) => ({
      itemId: a.itemId,
      points: a.points,
      maxPoints: a.maxPoints,
      at: a.createdAt,
      published: a.item.version.status === "published",
      topic: a.item.topics[0]?.topic.code ?? null,
    })),
  ];
}

/** Solved items and mistakes per topic. Only published items count, as in the number of items of a topic. */
async function userTopicProgress(userId: string) {
  return topicProgress((await gradedAnswers(userId)).filter((a) => a.published));
}

/** The progress bar of one topic. */
export async function oneTopicProgress(userId: string, topic: string): Promise<TopicProgress & { total: number }> {
  const [total, all] = await Promise.all([
    prisma.item.count({ where: { version: { status: "published" }, topics: { some: { topic: { code: topic } } } } }),
    userTopicProgress(userId),
  ]);
  return { ...(all.get(topic) ?? { solved: 0, mistakes: 0 }), total };
}

/** Topics for the practice page: how many items each has and how many of them the student has solved. */
export async function practiceTopics(userId: string, locale: Locale = DEFAULT_LOCALE) {
  const [counts, progress] = await Promise.all([
    prisma.itemTopic.groupBy({
      by: ["topicId"],
      where: { item: { version: { status: "published" } } },
      _count: { _all: true },
    }),
    userTopicProgress(userId),
  ]);
  const topics = await prisma.topic.findMany();
  const countById = new Map(counts.map((c) => [c.topicId, c._count._all]));
  return TOPICS.map((t) => {
    const row = topics.find((x) => x.code === t.code);
    return {
      code: t.code,
      name: topicName(t, locale),
      items: row ? (countById.get(row.id) ?? 0) : 0,
      progress: progress.get(t.code) ?? { solved: 0, mistakes: 0 },
    };
  });
}

export async function mistakeIds(userId: string) {
  return mistakeItemIds(await gradedAnswers(userId));
}

/** The student's current mistakes with where they come from, newest first. */
export async function listMistakes(userId: string, locale: Locale = DEFAULT_LOCALE) {
  const ids = await mistakeIds(userId);
  if (ids.length === 0) return [];
  const items = await prisma.item.findMany({
    where: { id: { in: ids } },
    include: { version: { select: { number: true } }, topics: { include: { topic: true } } },
  });
  const byId = new Map(items.map((i) => [i.id, i]));
  return ids
    .map((id) => byId.get(id))
    .filter((i): i is NonNullable<typeof i> => Boolean(i))
    .map((i) => ({
      itemId: i.id,
      versionNumber: i.version.number,
      position: i.position,
      text: ((i.body as { text?: string }).text ?? "").slice(0, 140),
      topic: i.topics[0] ? topicName(i.topics[0].topic, locale) : "",
    }));
}

async function assertCanPractice(user: { id: string; role: "student" | "teacher" | "admin" }, mode: PracticeMode) {
  if (mode.kind === "mistakes") return; // own mistakes are open to everyone
  if (!canPractice(await getAccessContext(user))) {
    throw new SessionError("subscription_required", 402, "Subscription required");
  }
}

/**
 * Items that can be practised by topic. Versions the student is taking right now are left out:
 * practice shows the key at once.
 */
function topicItems(userId: string, topic: string, now = new Date()): Prisma.ItemWhereInput {
  return {
    version: { status: "published", attempts: { none: { userId, submittedAt: null, deadlineAt: { gt: now } } } },
    topics: { some: { topic: { code: topic } } },
  };
}

export type PracticeItem = PublicItem & { versionNumber: number; topic: string };

/** Next item for the mode, without its key (NFR-04). `skip` = items already shown in this session. */
export async function nextPracticeItem(
  user: { id: string; role: "student" | "teacher" | "admin" },
  mode: PracticeMode,
  skip: string[] = [],
  locale: Locale = DEFAULT_LOCALE,
): Promise<PracticeItem | null> {
  await assertCanPractice(user, mode);
  let candidateIds: string[];
  if (mode.kind === "mistakes") {
    candidateIds = await mistakeIds(user.id);
  } else {
    const rows = await prisma.item.findMany({
      where: topicItems(user.id, mode.topic),
      select: { id: true },
    });
    candidateIds = rows.map((r) => r.id);
  }
  const practiced = await prisma.practiceAnswer.groupBy({
    by: ["itemId"],
    where: { userId: user.id, itemId: { in: candidateIds } },
    _max: { createdAt: true },
  });
  const last = new Map(practiced.map((p) => [p.itemId, p._max.createdAt!]));
  const id = pickNextItem(candidateIds, last, new Set(skip));
  if (!id) return null;
  const item = await prisma.item.findUniqueOrThrow({
    where: { id },
    include: { version: { select: { number: true } }, topics: { include: { topic: true } } },
  });
  return { ...toPublicItem(item), versionNumber: item.version.number, topic: item.topics[0] ? topicName(item.topics[0].topic, locale) : "" };
}

export type CheckResult = {
  points: number;
  maxPoints: number;
  status: "correct" | "partial" | "wrong" | "empty";
  correct: AnswerKey["correct"];
  correctText: string;
  explanation: string;
};

/** Grades one item for a user or a guest, without saving. */
export async function gradeItem(itemId: string, raw: unknown) {
  const item = await prisma.item.findUnique({ where: { id: itemId }, include: { version: { select: { status: true } } } });
  if (!item || item.version.status !== "published") throw new SessionError("not_found", 404, "Item not found");
  const response = parseResponse(item.type as ItemType, item.options, raw);
  const key = item.answerKey as AnswerKey;
  const score = scoreItem({ id: item.id, type: item.type as ItemType, answerKey: key, maxPoints: item.maxPoints }, response);
  const result: CheckResult = {
    points: score.points,
    maxPoints: score.maxPoints,
    status: score.status,
    correct: key.correct,
    correctText: formatKey(item.type, key as { correct: string }, item.options as Option[]),
    explanation: item.explanation,
  };
  return { item, response, result };
}

/** Checks a practice answer, saves it, and returns the key and the explanation. */
export async function checkPracticeAnswer(
  user: { id: string; role: "student" | "teacher" | "admin" },
  mode: PracticeMode,
  itemId: string,
  raw: unknown,
): Promise<CheckResult> {
  await assertCanPractice(user, mode);
  if (mode.kind === "mistakes" && !(await mistakeIds(user.id)).includes(itemId)) {
    throw new SessionError("forbidden", 403, "Not in your mistakes");
  }
  if (mode.kind === "topic" && !(await prisma.item.findFirst({ where: { id: itemId, ...topicItems(user.id, mode.topic) }, select: { id: true } }))) {
    throw new SessionError("forbidden", 403, "Not available for practice");
  }
  const { response, result } = await gradeItem(itemId, raw);
  await prisma.practiceAnswer.create({
    data: {
      userId: user.id,
      itemId,
      response: response as Prisma.InputJsonValue,
      points: result.points,
      maxPoints: result.maxPoints,
    },
  });
  return result;
}
