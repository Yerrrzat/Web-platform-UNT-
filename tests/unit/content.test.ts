import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { validateVersion } from "@/modules/content/validate";
import { scoreItem, type AnswerKey } from "@/modules/scoring";

/**
 * Checks the imported test versions (content/versions/*.json):
 * UNT structure, answer keys that point to real options, images that exist.
 */
type Block = { type: string; src?: string };
type Item = {
  position: number;
  type: "single" | "context" | "matching" | "multiple";
  body: { text: string; blocks?: Block[]; context?: { blocks?: Block[] }; left?: { id: string; images?: string[] }[] };
  options: { id: string; text: string; images?: string[] }[];
  answerKey: AnswerKey;
  maxPoints: number;
  topic: string;
};

const root = path.join(process.cwd(), "content");
const files = readdirSync(path.join(root, "versions")).filter((f) => f.endsWith(".json")).sort();
const versions = files.map((f) => JSON.parse(readFileSync(path.join(root, "versions", f), "utf8")) as { number: number; items: Item[] });
const TOPICS = ["HW", "NET", "INFO", "NUM", "LOG", "PYLOOP", "PYALG", "OS", "DB", "SQL", "AI", "EXCEL", "WEB"];

function expectedType(position: number) {
  if (position <= 25) return "single";
  if (position <= 30) return "context";
  if (position <= 35) return "matching";
  return "multiple";
}

function imagesOf(item: Item): string[] {
  const fromBlocks = (bs?: Block[]) => (bs ?? []).filter((b) => b.type === "image").map((b) => b.src!);
  return [
    ...fromBlocks(item.body.blocks),
    ...fromBlocks(item.body.context?.blocks),
    ...(item.body.left ?? []).flatMap((l) => l.images ?? []),
    ...item.options.flatMap((o) => o.images ?? []),
  ];
}

describe("imported test versions", () => {
  it("has 50 versions numbered 1..50", () => {
    expect(versions.map((v) => v.number)).toEqual(Array.from({ length: 50 }, (_, i) => i + 1));
  });

  for (const v of versions) {
    describe(`version ${v.number}`, () => {
      it("has 40 items in UNT order with a max score of 50", () => {
        expect(v.items.map((i) => i.position)).toEqual(Array.from({ length: 40 }, (_, i) => i + 1));
        for (const item of v.items) expect(item.type).toBe(expectedType(item.position));
        expect(v.items.reduce((s, i) => s + i.maxPoints, 0)).toBe(50);
      });

      it("has valid answer keys: the correct answer scores full points", () => {
        for (const item of v.items) {
          const ids = item.options.map((o) => o.id);
          expect(new Set(ids).size).toBe(ids.length);
          expect(ids.length).toBe(item.type === "multiple" ? 6 : 4);
          const key = item.answerKey as { correct: string | string[] | Record<string, string> };
          let response;
          if (item.type === "single" || item.type === "context") response = { choice: key.correct as string };
          else if (item.type === "multiple") response = { choices: key.correct as string[] };
          else {
            const pairs = key.correct as Record<string, string>;
            expect(Object.keys(pairs).sort()).toEqual((item.body.left ?? []).map((l) => l.id).sort());
            response = { pairs };
          }
          for (const value of [key.correct].flat().flatMap((k) => (typeof k === "string" ? [k] : Object.values(k)))) {
            expect(ids).toContain(value);
          }
          expect(scoreItem({ id: String(item.position), type: item.type, answerKey: item.answerKey, maxPoints: item.maxPoints }, response).points).toBe(item.maxPoints);
        }
      });

      it("passes the admin import validation with all images present", () => {
        const media = new Set(readdirSync(path.join(root, "media")));
        const result = validateVersion(v, media);
        expect(result.ok ? [] : result.errors).toEqual([]);
      });

      it("uses known topics and existing images", () => {
        for (const item of v.items) {
          expect(TOPICS).toContain(item.topic);
          for (const src of imagesOf(item)) expect(existsSync(path.join(root, "media", src)), src).toBe(true);
        }
      });
    });
  }
});
