import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { dictionary } from "@/i18n";
import { formatDate, formatMoney } from "@/i18n/format";
import { LOCALES, toLocale } from "@/i18n/locale";
import { enPlural, ruPlural } from "@/i18n/plural";
import { TOPICS, topicName } from "@/modules/content/topics";

/** Every string of a dictionary with its path; functions are called with sample values. */
function strings(value: unknown, at = ""): [string, string][] {
  if (typeof value === "string") return [[at, value]];
  if (typeof value === "function") return [[at, String(value(5, 5))]];
  return Object.entries(value as object).flatMap(([k, v]) => strings(v, at ? `${at}.${k}` : k));
}

const KAZAKH = /[әғқңөұүһі]/i;
const CYRILLIC = /[\u0400-\u04ff]/;

describe("dictionaries (FR-19, NFR-07)", () => {
  const kk = strings(dictionary("kk"));

  it.each(["ru", "en"] as const)("%s has the same strings as kk, lists included", (locale) => {
    expect(strings(dictionary(locale)).map(([k]) => k).sort()).toEqual(kk.map(([k]) => k).sort());
  });

  it.each(LOCALES)("%s has no empty strings", (locale) => {
    const empty = strings(dictionary(locale)).filter(([, v]) => !v.trim()).map(([k]) => k);
    expect(empty).toEqual(locale === "kk" ? ["contentNote"] : []); // nothing to explain to a Kazakh reader
  });

  it("no Kazakh is left in Russian and no Cyrillic in English", () => {
    expect(strings(dictionary("ru")).filter(([, v]) => KAZAKH.test(v))).toEqual([]);
    expect(strings(dictionary("en")).filter(([, v]) => CYRILLIC.test(v))).toEqual([]);
  });

  it("the code has no strings outside the dictionaries", () => {
    const files = (readdirSync("src", { recursive: true }) as string[])
      .map((f) => f.replaceAll(path.sep, "/"))
      .filter((f) => /\.tsx?$/.test(f) && !f.startsWith("i18n/") && f !== "modules/content/topics.ts");
    const found = files.flatMap((f) =>
      readFileSync(path.join("src", f), "utf8")
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .split(/\r?\n/)
        .map((l) => l.replace(/(^|\s)\/\/.*/, ""))
        .filter((l) => CYRILLIC.test(l))
        .map((l) => `${f}: ${l.trim()}`),
    );
    // the password rule lists the letters; the importer fills the database column that the pages do not show
    expect(found.filter((l) => !/validation\.ts: \.regex|importer\.ts: .*title:/.test(l))).toEqual([]);
  });
});

describe("words after a number", () => {
  it("Russian has three forms", () => {
    const word = (n: number) => ruPlural(n, "вопрос", "вопроса", "вопросов");
    expect([0, 1, 2, 5, 11, 21, 22, 112].map(word)).toEqual(["вопросов", "вопрос", "вопроса", "вопросов", "вопросов", "вопрос", "вопроса", "вопросов"]);
  });

  it("English has two", () => {
    expect([0, 1, 2].map((n) => enPlural(n, "day"))).toEqual(["days", "day", "days"]);
  });
});

describe("language of a request", () => {
  it("anything unknown is Kazakh", () => {
    expect([undefined, "", "de", "toString", "ru", "en"].map(toLocale)).toEqual(["kk", "kk", "kk", "kk", "ru", "en"]);
  });

  it("dates use the Almaty day", () => {
    const d = new Date("2026-12-18T20:30:00Z");
    expect(LOCALES.map((l) => formatDate(d, l))).toEqual(["19.12.2026", "19.12.2026", "19/12/2026"]);
  });

  it("prices keep the tenge sign", () => {
    expect(formatMoney(1990, "en")).toBe("1,990 ₸");
    expect(formatMoney(1990, "kk").replace(/\s/g, " ")).toBe("1 990 ₸");
  });
});

describe("topic names", () => {
  it("every topic has a name in every language", () => {
    for (const t of TOPICS) for (const l of LOCALES) expect(topicName(t, l)).not.toBe(t.code);
    expect(topicName({ code: "DB" }, "en")).toBe("Databases");
  });

  it("an unknown topic keeps the name from the database", () => {
    expect(topicName({ code: "NEW", nameKk: "Жаңа" }, "en")).toBe("Жаңа");
    expect(topicName({ code: "NEW" }, "ru")).toBe("NEW");
  });
});
