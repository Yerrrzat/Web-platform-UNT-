"use client";

import { setLocaleAction } from "@/i18n/actions";
import { useDict, useLocale } from "@/i18n/client";
import { LOCALE_NAMES, LOCALES } from "@/i18n/locale";

/** KZ / RU / EN. A plain form, so it also works before the scripts are loaded. */
export function LanguageSwitch() {
  const current = useLocale();
  const dict = useDict();
  return (
    <form action={setLocaleAction} className="lang-switch" role="group" aria-label={dict.nav.language}>
      {LOCALES.map((l) => (
        <button key={l} type="submit" name="locale" value={l} lang={l} aria-pressed={l === current} aria-label={LOCALE_NAMES[l].name} title={LOCALE_NAMES[l].name}>
          {LOCALE_NAMES[l].short}
        </button>
      ))}
    </form>
  );
}
