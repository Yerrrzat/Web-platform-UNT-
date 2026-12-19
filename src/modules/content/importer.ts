import type { Prisma, PrismaClient, VersionAccess, VersionStatus } from "@prisma/client";
import { contentOf, sameContent, type ItemContent } from "./revisions";
import type { VersionFile } from "./validate";

/**
 * Writes a validated version into the database (used by the seed and by the admin import, FR-14).
 * Relative imports only: prisma/seed.ts runs this file outside Next.js.
 */

/** Time for one 40-item informatics version, minutes. */
export const TIME_LIMIT_MIN = 80;

/** 1 = easier, 3 = harder, by the share of C-level items. */
export function difficultyOf(items: VersionFile["items"]) {
  const c = items.filter((i) => i.level === "C").length;
  return c >= 15 ? 3 : c >= 8 ? 2 : 1;
}

type Db = Pick<PrismaClient, "testVersion" | "item" | "itemTopic" | "topic" | "itemRevision">;

export type ImportOptions = {
  /** status and access of a NEW version; an existing version keeps what the admin set */
  status: VersionStatus;
  access: VersionAccess;
};

/** Imports the whole version or, if anything fails, nothing. */
export async function importVersion(client: PrismaClient, v: VersionFile, opts: ImportOptions) {
  return client.$transaction((tx) => writeVersion(tx, v, opts), { maxWait: 10_000, timeout: 60_000 });
}

async function writeVersion(db: Db, v: VersionFile, opts: ImportOptions) {
  const topicByCode = new Map((await db.topic.findMany()).map((t) => [t.code, t.id]));
  const common = { title: `Нұсқа ${v.number}`, timeLimitMin: TIME_LIMIT_MIN, difficulty: difficultyOf(v.items) };
  const existing = await db.testVersion.findUnique({ where: { number: v.number } });
  const version = existing
    ? await db.testVersion.update({ where: { id: existing.id }, data: common })
    : await db.testVersion.create({ data: { number: v.number, ...common, status: opts.status, access: opts.access } });

  const old = new Map((await db.item.findMany({ where: { versionId: version.id } })).map((i) => [i.position, i]));
  const replacedAt = new Date();

  // items are updated in place, so existing attempts keep their answers; the old content goes to the revisions
  for (const it of v.items) {
    const itemData = {
      type: it.type,
      body: it.body as Prisma.InputJsonValue,
      options: it.options as Prisma.InputJsonValue,
      answerKey: it.answerKey as Prisma.InputJsonValue,
      explanation: it.explanation,
      maxPoints: it.maxPoints,
    };
    const before = old.get(it.position);
    if (before && !sameContent(before, itemData as ItemContent)) {
      const { body, options, answerKey, ...rest } = contentOf(before);
      await db.itemRevision.create({
        data: {
          ...rest,
          body: body as Prisma.InputJsonValue,
          options: options as Prisma.InputJsonValue,
          answerKey: answerKey as Prisma.InputJsonValue,
          itemId: before.id,
          replacedAt,
        },
      });
    }
    const item = await db.item.upsert({
      where: { versionId_position: { versionId: version.id, position: it.position } },
      update: itemData,
      create: { ...itemData, versionId: version.id, position: it.position },
    });
    const topicId = topicByCode.get(it.topic);
    if (!topicId) throw new Error(`Unknown topic ${it.topic} in version ${v.number}, item ${it.position}`);
    await db.itemTopic.deleteMany({ where: { itemId: item.id } });
    await db.itemTopic.create({ data: { itemId: item.id, topicId } });
  }
  await db.item.deleteMany({ where: { versionId: version.id, position: { gt: v.items.length } } });
  return { version, created: !existing };
}
