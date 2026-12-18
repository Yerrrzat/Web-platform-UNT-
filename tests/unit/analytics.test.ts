import { describe, expect, it } from "vitest";
import {
  activationRate,
  averageScorePercent,
  completionRate,
  conversionRate,
  dailyAverageScore,
  funnel,
  parsePeriod,
  periodParam,
  pseudonym,
  scoreGrowth,
  studentRows,
  weeklyActive,
  type AttemptRow,
  type EventRow,
} from "@/modules/analytics/metrics";
import { toCsv, toExcelCsv } from "@/modules/analytics/csv";

const day = (n: number) => new Date(Date.UTC(2026, 10, n, 10, 0, 0)); // November 2026

function attempt(userId: string, n: number, score: number | null, submitted = true): AttemptRow {
  return { userId, startedAt: day(n), submittedAt: submitted ? day(n) : null, score, maxScore: 50 };
}

describe("activation", () => {
  const users = [
    { id: "u1", createdAt: day(1) },
    { id: "u2", createdAt: day(1) },
    { id: "u3", createdAt: day(2) },
    { id: "u4", createdAt: day(2) },
  ];

  it("is the share of students who started at least one test", () => {
    expect(activationRate(users, [attempt("u1", 3, 20), attempt("u1", 4, 25), attempt("u3", 3, 30)])).toBe(50);
  });

  it("returns null when there are no students (no data, not 0%)", () => {
    expect(activationRate([], [])).toBeNull();
  });
});

describe("completion", () => {
  it("is the share of started attempts that were submitted", () => {
    expect(completionRate([attempt("u1", 1, 10), attempt("u1", 2, 20), attempt("u2", 2, null, false)])).toBe(66.7);
  });

  it("returns null without attempts", () => {
    expect(completionRate([])).toBeNull();
  });
});

describe("average score", () => {
  it("counts only submitted attempts, in percent of the maximum", () => {
    expect(averageScorePercent([attempt("u1", 1, 25), attempt("u2", 1, 50), attempt("u3", 1, null, false)])).toBe(75);
  });

  it("returns null when nothing is submitted", () => {
    expect(averageScorePercent([attempt("u1", 1, null, false)])).toBeNull();
  });
});

describe("score growth (1st → 3rd attempt)", () => {
  it("averages the growth in percentage points over students with ≥ 3 attempts", () => {
    const attempts = [
      attempt("u1", 1, 10),
      attempt("u1", 3, 15),
      attempt("u1", 5, 20),
      attempt("u1", 7, 50),
      attempt("u2", 2, 25),
      attempt("u2", 4, 30),
      attempt("u2", 6, 25),
    ];
    expect(scoreGrowth(attempts)).toEqual({ average: 10, students: 2 });
  });

  it("uses the order of submission, not the order in the array", () => {
    expect(scoreGrowth([attempt("u1", 9, 40), attempt("u1", 1, 10), attempt("u1", 5, 20)]).average).toBe(60);
  });

  it("ignores students with fewer than 3 submitted attempts", () => {
    expect(scoreGrowth([attempt("u1", 1, 10), attempt("u1", 2, 40), attempt("u1", 3, 45, false)])).toEqual({
      average: null,
      students: 0,
    });
  });

  it("returns no data for an empty list", () => {
    expect(scoreGrowth([])).toEqual({ average: null, students: 0 });
  });
});

describe("conversion and funnel (events table)", () => {
  const events: EventRow[] = [
    { name: "registration", userId: "u1", createdAt: day(1) },
    { name: "registration", userId: "u2", createdAt: day(1) },
    { name: "registration", userId: "u3", createdAt: day(1) },
    { name: "registration", userId: "u4", createdAt: day(1) },
    { name: "test_start", userId: "u1", createdAt: day(2) },
    { name: "test_start", userId: "u1", createdAt: day(3) },
    { name: "test_start", userId: "u2", createdAt: day(2) },
    { name: "payment", userId: "u1", createdAt: day(4) },
  ];

  it("conversion = paid users / registered users", () => {
    expect(conversionRate(events)).toBe(25);
  });

  it("returns null without registrations", () => {
    expect(conversionRate([])).toBeNull();
  });

  it("funnel counts unique users per step", () => {
    const steps = Object.fromEntries(funnel(events).map((s) => [s.name, s.users]));
    expect(steps).toMatchObject({ registration: 4, test_start: 2, payment: 1, checkout_start: 0 });
  });
});

describe("daily average score", () => {
  it("returns one point per day; days without tests have null", () => {
    const series = dailyAverageScore([attempt("u1", 14, 25), attempt("u2", 14, 50), attempt("u3", 12, 10)], 3, day(14));
    expect(series).toEqual([
      { day: "2026-11-12", value: 20, count: 1 },
      { day: "2026-11-13", value: null, count: 0 },
      { day: "2026-11-14", value: 75, count: 2 },
    ]);
  });
});

describe("CSV export", () => {
  it("quotes values with commas and quotes", () => {
    expect(toCsv(["a", "b"], [["1", 'x,"y"']])).toBe('a,b\n1,"x,""y"""\n');
  });

  it("for Excel: semicolons, a UTF-8 BOM, values with semicolons quoted", () => {
    expect(toExcelCsv(["ID", "Сынып"], [["S-001", "11;Б"]])).toBe('\uFEFFID;Сынып\nS-001;"11;Б"\n');
  });
});

describe("funnel with the demo and email steps", () => {
  const events: EventRow[] = [
    { name: "demo_start", userId: null, createdAt: day(1), props: { visitor: "v1" } },
    { name: "demo_start", userId: null, createdAt: day(1), props: { visitor: "v1" } },
    { name: "demo_start", userId: null, createdAt: day(2), props: { visitor: "v2" } },
    { name: "demo_start", userId: null, createdAt: day(2), props: {} },
    { name: "demo_start", userId: "u9", createdAt: day(2) },
    { name: "registration", userId: "u1", createdAt: day(3) },
    { name: "registration", userId: "u2", createdAt: day(3) },
    { name: "test_start", userId: "u1", createdAt: day(4) },
  ];
  const steps = funnel(events, ["u1"]);
  const by = Object.fromEntries(steps.map((s) => [s.name, s]));

  it("starts with the demo and puts email verification after registration", () => {
    expect(steps.map((s) => s.name).slice(0, 4)).toEqual(["demo_start", "registration", "email_verified", "test_start"]);
  });

  it("counts demo guests by visitor id; an old event without one is one visitor", () => {
    expect(by.demo_start.users).toBe(4); // v1, v2, one without id, user u9
  });

  it("counts verified users from the list passed in", () => {
    expect(by.email_verified.users).toBe(1);
  });

  it("gives the share of the previous step, none for the first step or after an empty step", () => {
    expect(by.demo_start.ofPrevious).toBeNull();
    expect(by.registration.ofPrevious).toBe(50);
    expect(by.email_verified.ofPrevious).toBe(50);
    expect(by.test_start.ofPrevious).toBe(100);
    expect(by.checkout_start.ofPrevious).toBeNull(); // paywall_view had 0
  });
});

describe("active students per week", () => {
  it("counts unique students per 7-day window ending now, oldest first", () => {
    const now = day(28);
    const a = (u: string, n: number) => ({ userId: u, startedAt: day(n) });
    const weeks = weeklyActive([a("u1", 27), a("u1", 26), a("u2", 25), a("u3", 18), a("u1", 2)], 3, now);
    expect(weeks.map((w) => w.users)).toEqual([0, 1, 2]);
    expect(weeks[2].start).toEqual(day(21));
  });
});

describe("pilot students table", () => {
  it("numbers students by registration order", () => {
    expect(pseudonym(14)).toBe("S-014");
  });

  it("gives first and last score, growth from 2 tests, no names, busiest first", () => {
    const rows = studentRows(
      [
        { id: "u2", grade: 10 },
        { id: "u1", grade: 11 },
        { id: "u3", grade: null },
      ],
      ["u1", "u2", "u3"],
      [attempt("u1", 3, 28), attempt("u1", 9, 39), attempt("u1", 5, 31), attempt("u2", 4, 24), attempt("u2", 6, 30, false)],
      new Set(["u1"]),
    );
    expect(rows).toEqual([
      { id: "S-001", grade: 11, tests: 3, first: 28, last: 39, growth: 11, subscribed: true },
      { id: "S-002", grade: 10, tests: 1, first: 24, last: 24, growth: null, subscribed: false },
      { id: "S-003", grade: null, tests: 0, first: null, last: null, growth: null, subscribed: false },
    ]);
  });
});

describe("analytics period", () => {
  it("is 7, 30 or all time; anything else is 30 days", () => {
    expect([parsePeriod("7"), parsePeriod("all"), parsePeriod("30"), parsePeriod("x"), parsePeriod(undefined)]).toEqual([7, null, 30, 30, 30]);
    expect(periodParam(null)).toBe("all");
  });
});
