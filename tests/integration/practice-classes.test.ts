import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { classResults, createClassroom, getTeacherClass, joinClassroom, assignVersion } from "@/modules/classes/service";
import { checkDemoAnswer, DEMO_POSITIONS, DEMO_VERSION } from "@/modules/demo/demo";
import { checkPracticeAnswer, listMistakes, nextPracticeItem, oneTopicProgress, practiceTopics } from "@/modules/practice/service";
import { getDashboard } from "@/modules/dashboard/service";
import { getProgress } from "@/modules/progress/service";
import { createReport, ReportError, resolveReport } from "@/modules/reports/service";
import { startAttempt, submitAttempt, saveAnswer } from "@/modules/session/service";

const hasDb = Boolean(process.env.DATABASE_URL);

/** Practice, mistakes review, progress, error reports, demo and teacher classes against PostgreSQL. */
describe.skipIf(!hasDb)("practice and classes (PostgreSQL)", () => {
  const stamp = Date.now();
  const n = 70000 + Math.floor(Math.random() * 9000);
  let student: { id: string; role: "student" };
  let teacher: { id: string; role: "teacher" };
  let versionId = "";
  const items: { id: string; position: number }[] = [];

  beforeAll(async () => {
    const topic = await prisma.topic.upsert({ where: { code: "LOG" }, update: {}, create: { code: "LOG", nameKk: "Логика", nameRu: "Логика" } });
    const v = await prisma.testVersion.create({
      data: { number: n, title: `Practice test ${n}`, status: "published", access: "premium", timeLimitMin: 10 },
    });
    versionId = v.id;
    for (let p = 1; p <= 3; p++) {
      const item = await prisma.item.create({
        data: {
          versionId,
          position: p,
          type: "single",
          body: { text: `Practice item ${p}` },
          options: [
            { id: "A", text: "a" },
            { id: "B", text: "b" },
            { id: "C", text: "c" },
            { id: "D", text: "d" },
          ],
          answerKey: { correct: "B" },
          explanation: `Because B (${p})`,
          maxPoints: 1,
          topics: { create: { topicId: topic.id } },
        },
      });
      items.push({ id: item.id, position: p });
    }
    const s = await prisma.user.create({ data: { email: `it-prac-${stamp}@test.local`, displayName: "Practice student", emailVerifiedAt: new Date() } });
    const t = await prisma.user.create({ data: { email: `it-teach-${stamp}@test.local`, displayName: "Teacher", role: "teacher", emailVerifiedAt: new Date() } });
    student = { id: s.id, role: "student" };
    teacher = { id: t.id, role: "teacher" };
  });

  afterAll(async () => {
    await prisma.testVersion.deleteMany({ where: { number: n } });
    await prisma.event.deleteMany({ where: { userId: { in: [student.id, teacher.id] } } });
    await prisma.user.deleteMany({ where: { id: { in: [student.id, teacher.id] } } });
    await prisma.$disconnect();
  });

  it("practice by topic needs a subscription", async () => {
    await expect(nextPracticeItem(student, { kind: "topic", topic: "LOG" })).rejects.toMatchObject({ code: "subscription_required" });
  });

  it("a premium version is closed until the teacher assigns it to the student's class", async () => {
    await expect(startAttempt(student.id, versionId)).rejects.toMatchObject({ code: "subscription_required" });
    const c = await createClassroom(teacher.id, "11 А");
    expect(c.joinCode).toMatch(/^[A-Z2-9]{6}$/);
    await joinClassroom(student, c.joinCode.toLowerCase());
    await assignVersion(c.id, versionId, null);
    const { attempt } = await startAttempt(student.id, versionId);
    // item 1 right, item 2 wrong, item 3 not answered
    await saveAnswer(attempt.id, student.id, { itemId: items[0].id, response: { choice: "B" } });
    await saveAnswer(attempt.id, student.id, { itemId: items[1].id, response: { choice: "A" } });
    await submitAttempt(attempt.id, student.id);

    const cls = (await getTeacherClass(c.id, teacher.id))!;
    const results = await classResults(cls);
    expect(results.cell(student.id, versionId)).toEqual({ score: 1, max: 3 });
    // an unanswered item counts as 0 points for the class too
    expect(results.topics.find((tp) => tp.code === "LOG")).toMatchObject({ earned: 1, max: 3 });
    // another teacher cannot open the class
    expect(await getTeacherClass(c.id, student.id)).toBeNull();
  });

  it("a teacher cannot join a class as a student", async () => {
    const c = await prisma.classroom.findFirstOrThrow({ where: { teacherId: teacher.id } });
    await expect(joinClassroom(teacher, c.joinCode)).rejects.toMatchObject({ code: "teacher_cannot_join" });
    await expect(joinClassroom(student, "ZZZZZZ")).rejects.toMatchObject({ code: "not_found" });
  });

  it("the wrong answer is in mistakes; solving it in practice removes it", async () => {
    // item 1 right, item 2 wrong; item 3 was not answered, so it is not done yet
    expect(await oneTopicProgress(student.id, "LOG")).toMatchObject({ solved: 1, mistakes: 1 });
    let mistakes = await listMistakes(student.id);
    expect(mistakes.map((m) => m.position)).toEqual([2]);

    const next = await nextPracticeItem(student, { kind: "mistakes" });
    expect(next?.id).toBe(items[1].id);
    expect(next).not.toHaveProperty("answerKey");

    const wrong = await checkPracticeAnswer(student, { kind: "mistakes" }, items[1].id, { choice: "C" });
    expect(wrong).toMatchObject({ status: "wrong", correct: "B", explanation: "Because B (2)" });
    const right = await checkPracticeAnswer(student, { kind: "mistakes" }, items[1].id, { choice: "B" });
    expect(right.status).toBe("correct");

    mistakes = await listMistakes(student.id);
    expect(mistakes).toEqual([]);
    const progress = await oneTopicProgress(student.id, "LOG");
    expect(progress).toMatchObject({ solved: 2, mistakes: 0 });
    const card = (await practiceTopics(student.id)).find((t) => t.code === "LOG")!;
    expect({ ...card.progress, total: card.items }).toEqual(progress);
    // an item that is not a mistake cannot be "practised" without a subscription
    await expect(checkPracticeAnswer(student, { kind: "mistakes" }, items[0].id, { choice: "B" })).rejects.toMatchObject({ code: "forbidden" });
  });

  it("with a subscription the student practises by topic and the answers count in the progress", async () => {
    await prisma.subscription.create({
      data: { userId: student.id, plan: "monthly", status: "active", paidUntil: new Date(Date.now() + 86400000) },
    });
    const item = await nextPracticeItem(student, { kind: "topic", topic: "LOG" });
    expect(item).not.toBeNull();
    // any item of the topic can come (single, matching or multiple): answer in its format
    const first = (item!.options as { id: string }[])[0].id;
    const left = ((item!.body as { left?: { id: string }[] }).left ?? []).map((l) => l.id);
    const response =
      item!.type === "multiple"
        ? { choices: [first] }
        : item!.type === "matching"
          ? { pairs: Object.fromEntries(left.map((id) => [id, first])) }
          : { choice: first };
    const result = await checkPracticeAnswer(student, { kind: "topic", topic: "LOG" }, item!.id, response);
    expect(result.explanation.length).toBeGreaterThan(0);
    const p = await getProgress(student);
    expect(p.testsDone).toBe(1);
    expect(p.forecast?.estimate).toBe(17); // 1 of 3 points → 16.7 of 50
    expect(p.stats.find((s) => s.topic === "LOG")?.answered).toBeGreaterThanOrEqual(4);
  });

  it("the home dashboard sums up tests, practice and the day streak", async () => {
    const d = await getDashboard(student);
    expect(d.stats.variants).toBe(1);
    expect(d.stats.average).toBe(33);
    expect(d.stats.solved).toBeGreaterThanOrEqual(2); // item 1 in the test, item 2 fixed in practice
    expect(d.stats.streak).toBe(1);
    expect(d.recent[0]).toMatchObject({ score: 1, max: 3 });
    expect(d.open).toEqual([]);
  });

  it("reports need a comment, are limited, and the admin closes them", async () => {
    await expect(createReport(student.id, items[0].id, "abc")).rejects.toBeInstanceOf(ReportError);
    const r = await createReport(student.id, items[0].id, "  The key should be C, not B  ");
    expect(r.comment).toBe("The key should be C, not B");
    const closed = await resolveReport(r.id, "fixed");
    expect(closed.status).toBe("fixed");
    expect(closed.resolvedAt).toBeInstanceOf(Date);
  });

  it("the demo checks only its own items", async () => {
    await expect(checkDemoAnswer(items[0].id, { choice: "B" })).rejects.toMatchObject({ code: "forbidden" });
    const demo = await prisma.item.findFirst({ where: { version: { number: DEMO_VERSION }, position: DEMO_POSITIONS[0] } });
    if (demo) {
      const result = await checkDemoAnswer(demo.id, { choice: "A" });
      expect(result.explanation.length).toBeGreaterThan(0);
    }
  });
});
