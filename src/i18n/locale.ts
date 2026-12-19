/** Interface languages (FR-19, NFR-07). Kazakh is the default. */

export const LOCALES = ["kk", "ru", "en"] as const;
export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = "kk";

/** The language a guest chose. A logged-in user's language is in the account. */
export const LOCALE_COOKIE = "locale";

/** Each language in its own words, for the switcher and the profile. */
export const LOCALE_NAMES: Record<Locale, { name: string; short: string }> = {
  kk: { name: "Қазақша", short: "KZ" },
  ru: { name: "Русский", short: "RU" },
  en: { name: "English", short: "EN" },
};

export function isLocale(v: unknown): v is Locale {
  return (LOCALES as readonly unknown[]).includes(v);
}

/** Anything unknown or missing means the default language. */
export function toLocale(v: unknown): Locale {
  return isLocale(v) ? v : DEFAULT_LOCALE;
}
