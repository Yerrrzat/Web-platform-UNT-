"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDict } from "@/i18n/server";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/modules/auth/session";
import { trackEvent } from "@/modules/events/track";
import { resolveReport } from "@/modules/reports/service";
import { changeVersion, importUpload, type VersionChange } from "./admin";
import type { ValidationError } from "./validate";

/** Admin form actions (FR-14, FR-15). Every action checks the admin role on the server. */

export async function changeVersionAction(form: FormData) {
  const admin = await requireAdmin("/admin/versions");
  const versionId = String(form.get("versionId") ?? "");
  const field = form.get("field");
  const to = form.get("to");
  let change: VersionChange;
  if (field === "status" && (to === "draft" || to === "published")) change = { field, to };
  else if (field === "access" && (to === "free" || to === "premium")) change = { field, to };
  else throw new Error("Bad change");
  await changeVersion(versionId, change, admin.id);
  revalidatePath("/");
  revalidatePath("/admin/versions");
  revalidatePath(`/admin/versions/${versionId}`);
}

export type ImportState = { errors?: ValidationError[] };

export async function importVersionAction(_prev: ImportState, form: FormData): Promise<ImportState> {
  const admin = await requireAdmin("/admin/import");
  const m = (await getDict()).importErrors;
  const json = form.get("json");
  if (!(json instanceof File) || json.size === 0) {
    return { errors: [{ item: null, message: m.chooseFile }] };
  }
  const images = await Promise.all(
    form
      .getAll("images")
      .filter((f): f is File => f instanceof File && f.size > 0)
      .map(async (f) => ({ name: f.name, data: new Uint8Array(await f.arrayBuffer()) })),
  );
  const result = await importUpload({ json: await json.text(), images }, admin.id, m);
  if (!result.ok) return { errors: result.errors };
  revalidatePath("/admin/versions");
  revalidatePath("/");
  redirect(`/admin/versions/${result.versionId}?imported=${result.created ? "new" : "updated"}`);
}

/** FR-18: the admin closes a report as fixed or rejected. */
export async function resolveReportAction(form: FormData) {
  await requireAdmin("/admin/reports");
  const status = form.get("status");
  if (status !== "fixed" && status !== "rejected") throw new Error("Bad status");
  await resolveReport(String(form.get("reportId") ?? ""), status);
  revalidatePath("/admin/reports");
}

/** The admin gives or takes the teacher role. Admin accounts are not changed here. */
export async function setRoleAction(form: FormData) {
  const admin = await requireAdmin("/admin/users");
  const role = form.get("role");
  if (role !== "teacher" && role !== "student") throw new Error("Bad role");
  const userId = String(form.get("userId") ?? "");
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || user.role === "admin") throw new Error("Cannot change this user");
  await prisma.user.update({ where: { id: userId }, data: { role } });
  await trackEvent("admin_version_change", admin.id, { field: "role", userId, from: user.role, to: role });
  revalidatePath("/admin/users");
}
