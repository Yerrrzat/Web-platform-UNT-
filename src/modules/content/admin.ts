import { readdir, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import type { VersionAccess, VersionStatus } from "@prisma/client";
import { kk, type Dictionary } from "@/i18n/kk";
import { prisma } from "@/lib/db";
import { mediaDir } from "@/lib/media";
import { trackEvent } from "@/modules/events/track";
import { importVersion } from "./importer";
import { IMAGE_NAME_RE, validateVersion, type ValidationError } from "./validate";

/** Admin side of the content: version list, preview, publish/free switches, JSON import (FR-14, FR-15). */

export async function listVersionsForAdmin() {
  const versions = await prisma.testVersion.findMany({
    orderBy: { number: "asc" },
    include: { _count: { select: { items: true, attempts: true } } },
  });
  return versions.map((v) => ({
    id: v.id,
    number: v.number,
    title: v.title,
    status: v.status,
    access: v.access,
    items: v._count.items,
    attempts: v._count.attempts,
  }));
}

export async function getVersionForPreview(id: string) {
  return prisma.testVersion.findUnique({
    where: { id },
    include: {
      items: {
        orderBy: { position: "asc" },
        include: { topics: { include: { topic: true } } },
      },
    },
  });
}

export type VersionChange = { field: "status"; to: VersionStatus } | { field: "access"; to: VersionAccess };

/** Changes status or access and logs who did it and when (FR-15). Visible in the catalogue at once. */
export async function changeVersion(versionId: string, change: VersionChange, adminId: string) {
  const version = await prisma.testVersion.findUnique({ where: { id: versionId } });
  if (!version) throw new Error("Version not found");
  const from = change.field === "status" ? version.status : version.access;
  if (from === change.to) return version;
  const updated = await prisma.testVersion.update({
    where: { id: versionId },
    data: change.field === "status" ? { status: change.to } : { access: change.to },
  });
  await trackEvent("admin_version_change", adminId, {
    versionId,
    number: version.number,
    field: change.field,
    from,
    to: change.to,
  });
  return updated;
}

/** Latest status changes with the admin's name, for the log on the admin page. */
export async function recentVersionChanges(limit = 15) {
  const events = await prisma.event.findMany({
    where: { name: { in: ["admin_version_change", "admin_import"] } },
    orderBy: { createdAt: "desc" },
    take: limit,
    include: { user: { select: { displayName: true, email: true } } },
  });
  // events hold only ids (they are exported for analysis), so the email is looked up for the page
  const ids = events.map((e) => (e.props as { userId?: string }).userId).filter((id): id is string => Boolean(id));
  const users = await prisma.user.findMany({ where: { id: { in: ids } }, select: { id: true, email: true } });
  const emailById = new Map(users.map((u) => [u.id, u.email]));
  return events.map((e) => ({
    id: String(e.id),
    at: e.createdAt,
    name: e.name,
    admin: e.user?.displayName ?? e.user?.email ?? "—",
    props: e.props as Record<string, string | number | boolean>,
    email: emailById.get((e.props as { userId?: string }).userId ?? "") ?? "—",
  }));
}

async function existingImages(): Promise<Set<string>> {
  try {
    return new Set(await readdir(mediaDir()));
  } catch {
    return new Set();
  }
}

export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

export type ImportUpload = {
  json: string;
  images: { name: string; data: Uint8Array }[];
};

export type ImportResult =
  | { ok: true; versionId: string; number: number; created: boolean }
  | { ok: false; errors: ValidationError[] };

/**
 * Imports a version file with its images. A new version is created as a DRAFT and premium;
 * an existing version (same number) gets the new items but keeps its status and access.
 */
export async function importUpload(upload: ImportUpload, adminId: string, m: Dictionary["importErrors"] = kk.importErrors): Promise<ImportResult> {
  let data: unknown;
  try {
    data = JSON.parse(upload.json);
  } catch {
    return { ok: false, errors: [{ item: null, message: m.notJson }] };
  }

  const fileErrors: ValidationError[] = [];
  for (const img of upload.images) {
    if (!IMAGE_NAME_RE.test(img.name)) fileErrors.push({ item: null, message: m.imageName(img.name) });
    if (img.data.byteLength > MAX_IMAGE_BYTES) fileErrors.push({ item: null, message: m.imageTooBig(img.name) });
  }
  if (fileErrors.length) return { ok: false, errors: fileErrors };

  const available = await existingImages();
  for (const img of upload.images) available.add(img.name);
  const result = validateVersion(data, available, m);
  if (!result.ok) return result;

  const dir = mediaDir();
  await mkdir(dir, { recursive: true });
  const needed = new Set(result.images);
  for (const img of upload.images) {
    if (needed.has(img.name)) await writeFile(path.join(dir, img.name), img.data);
  }

  const { version, created } = await importVersion(prisma, result.version, { status: "draft", access: "premium" });
  await trackEvent("admin_import", adminId, { versionId: version.id, number: version.number, created });
  return { ok: true, versionId: version.id, number: version.number, created };
}
