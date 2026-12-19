import type { Locale } from "./locale";

/** Dates and numbers. Kazakh uses the same form as Russian here: 19.12.2026 and 1 990. */
const TAGS: Record<Locale, string> = { kk: "ru-RU", ru: "ru-RU", en: "en-GB" };

const timeZone = "Asia/Almaty";

export function formatDate(d: Date, locale: Locale) {
  return d.toLocaleDateString(TAGS[locale], { timeZone });
}

export function formatDateTime(d: Date, locale: Locale) {
  return d.toLocaleString(TAGS[locale], { timeZone });
}

export function formatMoney(kzt: number, locale: Locale) {
  return `${kzt.toLocaleString(TAGS[locale])} ₸`;
}
