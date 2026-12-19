import { DEFAULT_LOCALE, type Locale } from "@/i18n/locale";
import { prisma } from "@/lib/db";
import { topicName } from "@/modules/content/topics";
import { gradeItem, type CheckResult } from "@/modules/practice/service";
import { toPublicItem, type PublicItem } from "@/modules/session/rules";
import { SessionError } from "@/modules/session/service";

/**
 * Demo without registration (FR-04): 5 items of version 1 in different formats and topics,
 * checked one by one. Nothing is saved; only the start and finish are counted for the funnel.
 */
export const DEMO_VERSION = 1;
export const DEMO_POSITIONS = [1, 4, 6, 14, 37];

export type DemoItem = PublicItem & { topic: string };

export async function getDemoItems(locale: Locale = DEFAULT_LOCALE): Promise<DemoItem[]> {
  const items = await prisma.item.findMany({
    where: { version: { number: DEMO_VERSION, status: "published" }, position: { in: DEMO_POSITIONS } },
    orderBy: { position: "asc" },
    include: { topics: { include: { topic: true } } },
  });
  return items.map((i) => ({ ...toPublicItem(i), topic: i.topics[0] ? topicName(i.topics[0].topic, locale) : "" }));
}

/** Only the demo items can be checked here, so a guest cannot read other keys. */
export async function checkDemoAnswer(itemId: string, raw: unknown): Promise<CheckResult> {
  const item = await prisma.item.findUnique({ where: { id: itemId }, include: { version: { select: { number: true } } } });
  if (!item || item.version.number !== DEMO_VERSION || !DEMO_POSITIONS.includes(item.position)) {
    throw new SessionError("forbidden", 403, "Not a demo item");
  }
  return (await gradeItem(itemId, raw)).result;
}
