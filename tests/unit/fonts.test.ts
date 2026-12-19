import { existsSync, readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { describe, expect, it } from "vitest";

const fontkit = createRequire(import.meta.url)("fontkit") as { openSync(file: string): { characterSet: number[] } };

/** A letter that a font does not have comes from another font and stands out in the middle of a word. */
const LETTERS = "ӘәҒғҚқҢңӨөҰұҮүҺһІі" + "АаЯяЁёЩщЫы" + "AaZz09" + "₸№«»—…";

const layout = readFileSync("src/app/layout.tsx", "utf8");
const imports = [...layout.matchAll(/import "(@fontsource[^"]*)"/g)].map((m) => m[1]);

describe("fonts", () => {
  it("the layout loads the fonts", () => expect(imports.length).toBeGreaterThan(0));

  it.each(imports)("%s has every Kazakh letter", (name) => {
    const [scope, pkg, file] = name.split("/");
    const dir = path.join("node_modules", scope, pkg, "files");
    expect(existsSync(dir)).toBe(true);
    const style = file ? `-${path.basename(file, ".css")}-normal.woff2` : "-wght-normal.woff2";
    const has = new Set(readdirSync(dir).filter((f) => f.endsWith(style)).flatMap((f) => fontkit.openSync(path.join(dir, f)).characterSet));
    expect([...LETTERS].filter((c) => !has.has(c.codePointAt(0)!))).toEqual([]);
  });
});
