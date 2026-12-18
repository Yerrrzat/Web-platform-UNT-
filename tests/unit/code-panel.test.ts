import { describe, expect, it } from "vitest";
import { appendLines, MAX_LINES, MAX_LINE_CHARS, questionCode, readDraft, splitOutput, writeDraft } from "@/modules/code/panel";
import { isWeakTopic, kzDay, streakDays } from "@/modules/progress/streak";

describe("Python panel helpers", () => {
  it("keeps the output bounded", () => {
    const many = Array.from({ length: MAX_LINES + 50 }, (_, i) => ({ kind: "out" as const, text: String(i) }));
    const log = appendLines([], many);
    expect(log).toHaveLength(MAX_LINES);
    expect(log.at(-1)?.text).toBe(String(MAX_LINES + 49));
    expect(appendLines([], [{ kind: "out", text: "x".repeat(MAX_LINE_CHARS + 10) }])[0].text.length).toBe(MAX_LINE_CHARS + 1);
  });

  it("splits batched output into lines", () => {
    expect(splitOutput("out", "1\n2\n")).toEqual([
      { kind: "out", text: "1" },
      { kind: "out", text: "2" },
    ]);
  });

  it("saves drafts and survives blocked storage", () => {
    const data = new Map<string, string>();
    const store = () => ({ getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) });
    expect(writeDraft(store, "a", "print(1)")).toBe(true);
    expect(readDraft(store, "a")).toBe("print(1)");
    const blocked = () => {
      throw new Error("SecurityError");
    };
    expect(writeDraft(blocked, "a", "x")).toBe(false);
    expect(readDraft(blocked, "a")).toBeNull();
  });

  it("takes the code shown in a question: context, body blocks and the matching column", () => {
    expect(questionCode({ text: "Нәтиже?" })).toBeNull();
    expect(questionCode({ text: "", blocks: [{ type: "text", text: "a" }, { type: "code", code: "print(1)" }] })).toBe("print(1)");
    expect(
      questionCode({
        text: "",
        context: { blocks: [{ type: "code", code: "x = 5" }] },
        left: [{ id: "1", code: "print(x)" }, { id: "2" }],
      }),
    ).toBe("x = 5\n\nprint(x)");
  });
});

describe("streak", () => {
  const now = new Date("2026-12-13T08:00:00Z"); // 13:00 in Astana

  it("uses the Kazakhstan calendar day", () => {
    expect(kzDay(new Date("2026-12-12T20:00:00Z"))).toBe("2026-12-13"); // 01:00 next day in Astana
  });

  it("counts days in a row, today or up to yesterday", () => {
    const at = (iso: string) => new Date(iso);
    expect(streakDays([], now)).toBe(0);
    expect(streakDays([at("2026-12-13T04:00:00Z"), at("2026-12-12T10:00:00Z"), at("2026-12-11T10:00:00Z")], now)).toBe(3);
    // nothing today yet: the streak up to yesterday still counts
    expect(streakDays([at("2026-12-12T10:00:00Z"), at("2026-12-11T10:00:00Z")], now)).toBe(2);
    // a gap breaks it
    expect(streakDays([at("2026-12-13T04:00:00Z"), at("2026-12-11T10:00:00Z")], now)).toBe(1);
    expect(streakDays([at("2026-12-10T10:00:00Z")], now)).toBe(0);
  });

  it("marks a topic weak with enough answers and under 55%", () => {
    expect(isWeakTopic({ answered: 5, percent: 54 })).toBe(true);
    expect(isWeakTopic({ answered: 4, percent: 0 })).toBe(false);
    expect(isWeakTopic({ answered: 10, percent: 55 })).toBe(false);
  });
});
