import { en } from "./en";
import { kk, type Dictionary } from "./kk";
import type { Locale } from "./locale";
import { ru } from "./ru";

const dictionaries: Record<Locale, Dictionary> = { kk, ru, en };

/** The strings of one language. Pages use getDict() from ./server, client components useDict() from ./client. */
export function dictionary(locale: Locale): Dictionary {
  return dictionaries[locale];
}

export type { Dictionary };
