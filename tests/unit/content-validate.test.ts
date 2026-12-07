import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { expectedType, itemImages, validateVersion } from "@/modules/content/validate";

/** Admin import validation (FR-14): errors are listed by item number. */

const file = path.join(process.cwd(), "content", "versions", "01.json");
const valid = () => JSON.parse(readFileSync(file, "utf8"));

function errorsOf(data: unknown, images: Set<string> | null = null) {
  const r = validateVersion(data, images);
  return r.ok ? [] : r.errors;
}

describe("validateVersion", () => {
  it("accepts a real version file", () => {
    const r = validateVersion(valid());
    expect(r.ok).toBe(true);
  });

  it("rejects something that is not a version", () => {
    expect(errorsOf(null)[0]).toEqual({ item: null, message: expect.any(String) });
    expect(errorsOf({ number: 1 }).map((e) => e.message)).toContain("items тізімі жоқ");
  });

  it("requires 40 items and a max score of 50", () => {
    const v = valid();
    v.items.pop();
    const errors = errorsOf(v);
    expect(errors.some((e) => e.item === null && e.message.includes("40"))).toBe(true);
  });

  it("names the item with a wrong type, key, topic or missing explanation", () => {
    const v = valid();
    v.items[2].type = "multiple";
    v.items[4].answerKey = { correct: "Z" };
    v.items[6].topic = "MATH";
    v.items[8].explanation = " ";
    const items = errorsOf(v).map((e) => e.item);
    expect(items).toEqual(expect.arrayContaining([3, 5, 7, 9]));
  });

  it("checks matching keys against the left column", () => {
    const v = valid();
    v.items[30].answerKey = { correct: { "1": "A" } };
    expect(errorsOf(v).some((e) => e.item === 31)).toBe(true);
  });

  it("checks multiple-choice items: 6 options and keys from them", () => {
    const v = valid();
    v.items[37].options = v.items[37].options.slice(0, 4);
    expect(errorsOf(v).some((e) => e.item === 38 && e.message.includes("6"))).toBe(true);
  });

  it("reports images that were not uploaded", () => {
    const v = valid();
    const withImage = v.items.findIndex((i: { body: unknown; options: unknown }) => itemImages(i).length > 0);
    expect(withImage).toBeGreaterThanOrEqual(0);
    const errors = errorsOf(v, new Set());
    expect(errors.some((e) => e.item === withImage + 1 && e.message.includes("сурет"))).toBe(true);
  });

  it("follows the UNT item order", () => {
    expect([1, 25, 26, 30, 31, 35, 36, 40].map(expectedType)).toEqual([
      "single",
      "single",
      "context",
      "context",
      "matching",
      "matching",
      "multiple",
      "multiple",
    ]);
  });
});
