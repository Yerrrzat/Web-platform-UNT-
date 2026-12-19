import { describe, expect, it } from "vitest";
import { canOpen, canPractice, NO_ACCESS } from "@/modules/billing/access";
import { newJoinCode, normalizeJoinCode, validClassName } from "@/modules/classes/rules";
import { mistakeItemIds, pickNextItem, topicProgress, topicStats } from "@/modules/practice/rules";
import { forecastScore, recommendations, weakTopics } from "@/modules/progress/forecast";

const day = (n: number) => new Date(Date.UTC(2026, 11, n));

describe("mistakes review", () => {
  it("keeps items whose latest answer is not fully correct, newest first", () => {
    const ids = mistakeItemIds([
      { itemId: "a", points: 0, maxPoints: 1, at: day(1) },
      { itemId: "a", points: 1, maxPoints: 1, at: day(2) }, // fixed in practice
      { itemId: "b", points: 1, maxPoints: 1, at: day(1) },
      { itemId: "b", points: 0, maxPoints: 1, at: day(3) }, // wrong again
      { itemId: "c", points: 1, maxPoints: 2, at: day(2) }, // partial
    ]);
    expect(ids).toEqual(["b", "c"]);
  });
});

describe("practice item choice", () => {
  it("gives never-answered items first, then the one answered longest ago", () => {
    const last = new Map([
      ["a", day(3)],
      ["b", day(1)],
    ]);
    expect(pickNextItem(["a", "b", "c"], last, new Set(), () => 0)).toBe("c");
    expect(pickNextItem(["a", "b"], last)).toBe("b");
    expect(pickNextItem(["a", "b"], last, new Set(["a", "b"]))).toBeNull();
  });

  it("counts points per topic", () => {
    const stats = topicStats([
      { topic: "SQL", points: 1, maxPoints: 1 },
      { topic: "SQL", points: 0, maxPoints: 1 },
      { topic: "LOG", points: 2, maxPoints: 2 },
    ]);
    expect(stats.find((s) => s.topic === "SQL")).toMatchObject({ answered: 2, percent: 50 });
    expect(stats.find((s) => s.topic === "LOG")).toMatchObject({ percent: 100 });
  });
});

describe("progress in a topic", () => {
  const a = (itemId: string, points: number, n: number, topic: string | null = "SQL", maxPoints = 1) => ({ itemId, points, maxPoints, at: day(n), topic });

  it("counts different items, so solving one item again does not move the bar", () => {
    expect(topicProgress([a("a", 1, 1), a("a", 1, 2), a("a", 1, 3)]).get("SQL")).toEqual({ solved: 1, mistakes: 0 });
  });

  it("looks at the latest answer, and a partly correct one is a mistake", () => {
    const p = topicProgress([a("a", 0, 1), a("a", 1, 2), a("b", 1, 1), a("b", 0, 2), a("c", 1, 1, "SQL", 2), a("d", 1, 1, "LOG"), a("e", 1, 1, null)]);
    expect(p.get("SQL")).toEqual({ solved: 1, mistakes: 2 });
    expect(p.get("LOG")).toEqual({ solved: 1, mistakes: 0 });
    expect(p.size).toBe(2);
  });
});

describe("score forecast", () => {
  it("is null before the first full test", () => {
    expect(forecastScore([])).toBeNull();
  });

  it("weights the latest tests most and shows the trend", () => {
    const f = forecastScore([
      { score: 20, max: 50, at: day(1) },
      { score: 30, max: 50, at: day(2) },
      { score: 40, max: 50, at: day(3) },
    ])!;
    // (20*1 + 30*2 + 40*3) / 6 = 33.3
    expect(f.estimate).toBe(33);
    expect(f.trend).toBe("up");
    expect(f.low).toBeLessThan(f.estimate);
    expect(f.high).toBeGreaterThan(f.estimate);
    expect(f.high).toBeLessThanOrEqual(50);
  });

  it("scales to 50 and has a wide range after one test", () => {
    const f = forecastScore([{ score: 25, max: 25, at: day(1) }])!;
    expect(f.estimate).toBe(50);
    expect(f.high).toBe(50);
    expect(f.estimate - f.low).toBeGreaterThanOrEqual(6);
  });
});

describe("recommendations", () => {
  const weak = weakTopics([
    { topic: "SQL", answered: 5, points: 1, max: 5, percent: 20 },
    { topic: "LOG", answered: 4, points: 2, max: 4, percent: 50 },
    { topic: "NUM", answered: 1, points: 0, max: 1, percent: 0 }, // too few answers
    { topic: "WEB", answered: 6, points: 6, max: 6, percent: 100 },
  ]);

  it("weak topics need enough answers and are sorted from the weakest", () => {
    expect(weak.map((w) => w.topic)).toEqual(["SQL", "LOG"]);
  });

  it("first a full test, then weak topics, mistakes and the next test", () => {
    expect(recommendations({ testsDone: 0, weak, mistakes: 3, nextVersionNumber: 1 })).toEqual([{ kind: "first_test", versionNumber: 1 }]);
    expect(recommendations({ testsDone: 2, weak, mistakes: 3, nextVersionNumber: 4 }).map((r) => r.kind)).toEqual([
      "practice_topic",
      "practice_topic",
      "mistakes",
      "next_test",
    ]);
  });
});

describe("class join codes", () => {
  it("are 6 characters without look-alike letters", () => {
    const code = newJoinCode();
    expect(code).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
  });

  it("accept what students type", () => {
    expect(normalizeJoinCode(" ab3-de9 ")).toBe("AB3DE9");
    expect(normalizeJoinCode("AB0DE9")).toBeNull(); // 0 is not used
    expect(normalizeJoinCode("ABC")).toBeNull();
  });

  it("class names are 2–60 characters", () => {
    expect(validClassName("  11  «А» ")).toBe("11 «А»");
    expect(validClassName("A")).toBeNull();
  });
});

describe("access", () => {
  const premium = { id: "v1", access: "premium" as const };
  it("opens premium versions with a subscription, a class assignment, or for teachers", () => {
    expect(canOpen(premium, NO_ACCESS)).toBe(false);
    expect(canOpen(premium, { ...NO_ACCESS, hasSubscription: true })).toBe(true);
    expect(canOpen(premium, { ...NO_ACCESS, assignedVersionIds: new Set(["v1"]) })).toBe(true);
    expect(canOpen(premium, { ...NO_ACCESS, role: "teacher" })).toBe(true);
    expect(canOpen({ id: "v2", access: "free" }, NO_ACCESS)).toBe(true);
  });

  it("practice by topic needs a subscription (teachers and admins have it)", () => {
    expect(canPractice(NO_ACCESS)).toBe(false);
    expect(canPractice({ ...NO_ACCESS, hasSubscription: true })).toBe(true);
    expect(canPractice({ ...NO_ACCESS, role: "admin" })).toBe(true);
  });
});
