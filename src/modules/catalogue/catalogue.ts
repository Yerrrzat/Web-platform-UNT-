import { prisma } from "@/lib/db";
import { canOpen, type AccessContext } from "@/modules/billing/access";

/** Published versions for the catalogue, with a lock for premium ones (FR-03, FR-11). */
export async function listPublishedVersions(ctx: AccessContext) {
  const versions = await prisma.testVersion.findMany({
    where: { status: "published" },
    orderBy: { number: "asc" },
    include: { items: { select: { maxPoints: true } } },
  });
  return versions.map((v) => ({
    id: v.id,
    number: v.number,
    title: v.title,
    access: v.access,
    timeLimitMin: v.timeLimitMin,
    itemCount: v.items.length,
    maxScore: v.items.reduce((s, i) => s + i.maxPoints, 0),
    locked: !canOpen(v, ctx),
    assigned: ctx.assignedVersionIds.has(v.id),
  }));
}
