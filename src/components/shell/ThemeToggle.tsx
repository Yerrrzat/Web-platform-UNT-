"use client";

import { useEffect, useState } from "react";
import { useDict } from "@/i18n/client";
import { THEME_COOKIE } from "./theme";

/** Light / dark theme (drill tokens). The choice is kept in a cookie so the server renders it without a flash. */
export function ThemeToggle() {
  const dict = useDict();
  const [dark, setDark] = useState(false);

  useEffect(() => {
    setDark(document.documentElement.dataset.theme === "dark");
  }, []);

  function toggle() {
    const next = dark ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    document.cookie = `${THEME_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
    setDark(!dark);
  }

  return (
    <button type="button" className="icon-btn" onClick={toggle} aria-pressed={dark} title={dark ? dict.nav.themeLight : dict.nav.themeDark}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {dark ? (
          <path d="M12 3v2M12 19v2M5 5l1.4 1.4M17.6 17.6L19 19M3 12h2M19 12h2M5 19l1.4-1.4M17.6 6.4L19 5M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z" />
        ) : (
          <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
        )}
      </svg>
      <span className="sr-only">{dark ? dict.nav.themeLight : dict.nav.themeDark}</span>
    </button>
  );
}
