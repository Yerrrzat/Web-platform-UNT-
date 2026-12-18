"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireTeacher, requireUser } from "@/modules/auth/session";
import { trackEvent } from "@/modules/events/track";
import { assignVersion, ClassError, createClassroom, getTeacherClass, joinClassroom, removeAssignment, removeMember } from "./service";
import { validClassName } from "./rules";

/** Teacher and student actions for classes. The class owner is checked on every call. */

export type ClassFormState = { error?: string; joined?: string };

export async function createClassAction(_prev: ClassFormState, form: FormData): Promise<ClassFormState> {
  const teacher = await requireTeacher("/teacher");
  const name = validClassName(String(form.get("name") ?? ""));
  if (!name) return { error: "badName" };
  const c = await createClassroom(teacher.id, name);
  redirect(`/teacher/${c.id}`);
}

async function ownClass(form: FormData) {
  const teacher = await requireTeacher("/teacher");
  const classroomId = String(form.get("classroomId") ?? "");
  const c = await getTeacherClass(classroomId, teacher.id, teacher.role === "admin");
  if (!c) throw new Error("Not your class");
  return c;
}

export async function assignAction(form: FormData) {
  const c = await ownClass(form);
  const versionId = String(form.get("versionId") ?? "");
  const version = await prisma.testVersion.findUnique({ where: { id: versionId } });
  if (!version || version.status !== "published") throw new Error("Bad version");
  const due = String(form.get("dueAt") ?? "");
  const dueAt = /^\d{4}-\d{2}-\d{2}$/.test(due) ? new Date(`${due}T23:59:59+05:00`) : null;
  await assignVersion(c.id, versionId, dueAt);
  revalidatePath(`/teacher/${c.id}`);
}

export async function unassignAction(form: FormData) {
  const c = await ownClass(form);
  await removeAssignment(c.id, String(form.get("versionId") ?? ""));
  revalidatePath(`/teacher/${c.id}`);
}

export async function removeMemberAction(form: FormData) {
  const c = await ownClass(form);
  await removeMember(c.id, String(form.get("userId") ?? ""));
  revalidatePath(`/teacher/${c.id}`);
}

export async function joinClassAction(_prev: ClassFormState, form: FormData): Promise<ClassFormState> {
  const user = await requireUser("/join");
  try {
    const c = await joinClassroom(user, String(form.get("code") ?? ""));
    await trackEvent("class_join", user.id, { classroomId: c.id });
    revalidatePath("/");
    return { joined: c.name };
  } catch (e) {
    if (e instanceof ClassError) return { error: e.code };
    throw e;
  }
}
