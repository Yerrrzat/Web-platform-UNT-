import { Prisma } from "@prisma/client";
import { DEFAULT_LOCALE, type Locale } from "@/i18n/locale";
import { prisma } from "@/lib/db";
import { topicName } from "@/modules/content/topics";
import { topicBreakdown } from "@/modules/results/results";
import { newJoinCode, normalizeJoinCode } from "./rules";

/** Teacher classes: join by code, assigned versions, class results (B2B pilot). */

export class ClassError extends Error {
  constructor(public code: "not_found" | "bad_code" | "teacher_cannot_join") {
    super(code);
  }
}

export async function createClassroom(teacherId: string, name: string) {
  for (let i = 0; i < 5; i++) {
    try {
      return await prisma.classroom.create({ data: { teacherId, name, joinCode: newJoinCode() } });
    } catch (e) {
      // the code is already used: try another one
      if (!(e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002")) throw e;
    }
  }
  throw new Error("Could not generate a join code");
}

export async function listTeacherClasses(teacherId: string) {
  return prisma.classroom.findMany({
    where: { teacherId },
    orderBy: { createdAt: "desc" },
    include: { _count: { select: { members: true, assignments: true } } },
  });
}

/** The class with everything the teacher page shows. Null if it is not this teacher's class. */
export async function getTeacherClass(classroomId: string, teacherId: string, isAdmin = false) {
  const c = await prisma.classroom.findUnique({
    where: { id: classroomId },
    include: {
      members: { include: { user: { select: { id: true, displayName: true, email: true } } }, orderBy: { joinedAt: "asc" } },
      assignments: { include: { version: { select: { id: true, number: true, title: true } } }, orderBy: { createdAt: "asc" } },
    },
  });
  if (!c || (c.teacherId !== teacherId && !isAdmin)) return null;
  return c;
}

/**
 * Results table: for each student and each assigned version the best submitted score,
 * plus the class topic breakdown over those attempts.
 */
export async function classResults(classroom: NonNullable<Awaited<ReturnType<typeof getTeacherClass>>>, locale: Locale = DEFAULT_LOCALE) {
  const userIds = classroom.members.map((m) => m.userId);
  const versionIds = classroom.assignments.map((a) => a.versionId);
  const attempts = userIds.length && versionIds.length
    ? await prisma.attempt.findMany({
        where: { userId: { in: userIds }, versionId: { in: versionIds }, submittedAt: { not: null } },
        include: {
          version: { include: { items: { select: { maxPoints: true } } } },
          answers: { include: { item: { include: { topics: { include: { topic: true } } } } } },
        },
      })
    : [];
  const best = new Map<string, { score: number; max: number }>();
  for (const a of attempts) {
    const key = `${a.userId}:${a.versionId}`;
    const max = a.version.items.reduce((s, i) => s + i.maxPoints, 0);
    const prev = best.get(key);
    if (!prev || (a.score ?? 0) > prev.score) best.set(key, { score: a.score ?? 0, max });
  }
  const topicItems = attempts.flatMap((a) =>
    a.answers.map((ans) => ({
      itemId: ans.itemId,
      position: ans.item.position,
      hasAnswer: true,
      points: ans.points ?? 0,
      maxPoints: ans.item.maxPoints,
      topics: ans.item.topics.map((t) => ({ code: t.topic.code, name: topicName(t.topic, locale) })),
    })),
  );
  return {
    cell: (userId: string, versionId: string) => best.get(`${userId}:${versionId}`) ?? null,
    topics: topicBreakdown(topicItems),
    submitted: attempts.length,
  };
}

export async function assignVersion(classroomId: string, versionId: string, dueAt: Date | null) {
  return prisma.assignment.upsert({
    where: { classroomId_versionId: { classroomId, versionId } },
    update: { dueAt },
    create: { classroomId, versionId, dueAt },
  });
}

export async function removeAssignment(classroomId: string, versionId: string) {
  await prisma.assignment.deleteMany({ where: { classroomId, versionId } });
}

export async function removeMember(classroomId: string, userId: string) {
  await prisma.classMember.deleteMany({ where: { classroomId, userId } });
}

/** A student joins a class with the code from the teacher. Joining twice is harmless. */
export async function joinClassroom(user: { id: string; role: string }, rawCode: string) {
  if (user.role !== "student") throw new ClassError("teacher_cannot_join");
  const code = normalizeJoinCode(rawCode);
  if (!code) throw new ClassError("bad_code");
  const classroom = await prisma.classroom.findUnique({ where: { joinCode: code } });
  if (!classroom) throw new ClassError("not_found");
  await prisma.classMember.upsert({
    where: { classroomId_userId: { classroomId: classroom.id, userId: user.id } },
    update: {},
    create: { classroomId: classroom.id, userId: user.id },
  });
  return classroom;
}

/** Classes of a student with their assignments, for the catalogue. */
export async function studentClasses(userId: string) {
  return prisma.classroom.findMany({
    where: { members: { some: { userId } } },
    include: {
      teacher: { select: { displayName: true } },
      assignments: { include: { version: { select: { id: true, number: true, title: true, status: true } } }, orderBy: { createdAt: "asc" } },
    },
  });
}
