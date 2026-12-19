import { getDict } from "@/i18n/server";
import { toExcelCsv } from "@/modules/analytics/csv";
import { parsePeriod, periodParam } from "@/modules/analytics/metrics";
import { getStudentTable } from "@/modules/analytics/queries";
import { getCurrentUser } from "@/modules/auth/session";

/**
 * GET /api/admin/students?days=30 (7, 30 or all) — the pilot students table for Excel, admins only.
 * Pseudonymous: S-001 ids, no names or emails. Semicolons and a UTF-8 BOM so Excel reads Kazakh text.
 */
export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") return new Response("Forbidden", { status: 403 });

  const t = (await getDict()).analytics;
  const c = t.cols;
  const period = parsePeriod(new URL(request.url).searchParams.get("days"));
  const rows = await getStudentTable(period);
  const n = (v: number | null) => (v === null ? "" : String(v));
  const csv = toExcelCsv(
    [c.id, c.grade, c.tests, c.first, c.last, c.growth, c.subscription],
    rows.map((r) => [
      r.id,
      n(r.grade),
      String(r.tests),
      n(r.first),
      n(r.last),
      r.growth === null ? "" : `${r.growth > 0 ? "+" : ""}${r.growth}`,
      r.subscribed ? t.yes : t.no,
    ]),
  );
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="pilot-students-${periodParam(period)}.csv"`,
    },
  });
}
