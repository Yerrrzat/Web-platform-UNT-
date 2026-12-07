import type { ReportStatus } from "@prisma/client";
import { prisma } from "@/lib/db";

/** "There is a mistake in this item" reports (FR-18). */

export const REPORT_MIN = 5;
export const REPORT_MAX = 1000;
/** A student can have at most this many open reports (protection from spam). */
export const MAX_OPEN_REPORTS = 20;

export class ReportError extends Error {
  constructor(public code: "too_short" | "too_many" | "not_found") {
    super(code);
  }
}

export async function createReport(userId: string, itemId: string, comment: string) {
  const text = comment.trim();
  if (text.length < REPORT_MIN) throw new ReportError("too_short");
  const item = await prisma.item.findUnique({ where: { id: itemId }, select: { id: true } });
  if (!item) throw new ReportError("not_found");
  const open = await prisma.errorReport.count({ where: { userId, status: "open" } });
  if (open >= MAX_OPEN_REPORTS) throw new ReportError("too_many");
  return prisma.errorReport.create({ data: { userId, itemId, comment: text.slice(0, REPORT_MAX) } });
}

export async function listReports(status: ReportStatus) {
  return prisma.errorReport.findMany({
    where: { status },
    orderBy: { createdAt: status === "open" ? "asc" : "desc" },
    take: 200,
    include: {
      user: { select: { displayName: true, email: true } },
      item: { select: { position: true, body: true, version: { select: { id: true, number: true } } } },
    },
  });
}

export async function countOpenReports() {
  return prisma.errorReport.count({ where: { status: "open" } });
}

export async function resolveReport(id: string, status: Exclude<ReportStatus, "open">) {
  return prisma.errorReport.update({ where: { id }, data: { status, resolvedAt: new Date() } });
}
