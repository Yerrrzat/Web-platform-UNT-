import { isDeepStrictEqual } from "node:util";
import type { Item, Prisma } from "@prisma/client";

/**
 * Items are edited in place by the import. The old text is kept in item_revisions, so an attempt is always
 * shown, scored and reviewed with the items as they were when it started.
 * Relative imports only: prisma/seed.ts uses this file outside Next.js.
 */

export type ItemContent = Pick<Item, "type" | "body" | "options" | "answerKey" | "explanation" | "maxPoints">;

export function contentOf(item: ItemContent): ItemContent {
  const { type, body, options, answerKey, explanation, maxPoints } = item;
  return { type, body, options, answerKey, explanation, maxPoints };
}

/** The database returns JSON keys in another order, so text comparison would see changes that are not there. */
export function sameContent(a: ItemContent, b: ItemContent): boolean {
  return isDeepStrictEqual(contentOf(a), contentOf(b));
}

/** Replaces each item's content with the first revision made after `at`; unchanged items stay as they are. */
export function applyRevisions<T extends ItemContent & { id: string }>(
  items: T[],
  revisions: (ItemContent & { itemId: string; replacedAt: Date })[],
  at: Date,
): T[] {
  const first = new Map<string, (typeof revisions)[number]>();
  for (const r of revisions) {
    if (r.replacedAt <= at) continue;
    const known = first.get(r.itemId);
    if (!known || r.replacedAt < known.replacedAt) first.set(r.itemId, r);
  }
  return items.map((i) => {
    const r = first.get(i.id);
    return r ? { ...i, ...contentOf(r) } : i;
  });
}

/** The items as they were at the given time (the start of an attempt). */
export async function itemsAsOf<T extends ItemContent & { id: string }>(
  db: Pick<Prisma.TransactionClient, "itemRevision">,
  items: T[],
  at: Date,
): Promise<T[]> {
  const revisions = await db.itemRevision.findMany({
    where: { itemId: { in: items.map((i) => i.id) }, replacedAt: { gt: at } },
  });
  return revisions.length ? applyRevisions(items, revisions, at) : items;
}
