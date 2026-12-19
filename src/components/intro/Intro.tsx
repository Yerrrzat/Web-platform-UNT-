"use client";

import { useEffect, useRef, useState } from "react";
import { useDict } from "@/i18n/client";
import { INTRO_COOKIE } from "./cookie";
import { ASSEMBLED_AT, FLYING, LEAVE_AT, placedCount, TIMING } from "./pieces";
import { createScene } from "./scene";

const PLAY_EVENT = "intro:play";

type Phase = "off" | "play" | "done" | "leaving";

const seen = () => typeof document !== "undefined" && document.cookie.includes(`${INTRO_COOKIE}=`);

/**
 * Intro of the guest home page (Intro mock-up, about 5 s): a jigsaw globe comes together, then a tunnel of code.
 * The server renders it on the first visit, so the page under it does not flash; the replay button starts it again.
 * It never blocks the site: it can be skipped, it is off with prefers-reduced-motion, and CSS hides it without JS.
 */
export function Intro({ auto }: { auto: boolean }) {
  const dict = useDict();
  const t = dict.home.intro;
  // the cookie is checked again because the browser's back button may bring back the first render
  const [phase, setPhase] = useState<Phase>(() => (auto && !seen() ? "play" : "off"));
  const [placed, setPlaced] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const skip = useRef<HTMLButtonElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const open = phase !== "off";

  useEffect(() => {
    const play = (e: Event) => {
      opener.current = (e as CustomEvent<HTMLElement>).detail;
      setPlaced(0);
      setPhase("play");
    };
    window.addEventListener(PLAY_EVENT, play);
    return () => window.removeEventListener(PLAY_EVENT, play);
  }, []);

  useEffect(() => {
    const el = root.current;
    if (!open || !el || !canvas.current) return;
    document.cookie = `${INTRO_COOKIE}=1; path=/; max-age=31536000; samesite=lax`;
    // reduced motion, or the scripts came so late that CSS has already shown the page
    const hidden = window.matchMedia("(prefers-reduced-motion: reduce)").matches || getComputedStyle(el).visibility === "hidden";
    const scene = hidden ? null : createScene(canvas.current);
    if (!scene) {
      setPhase("off");
      return;
    }
    el.dataset.playing = "";
    el.focus({ preventScroll: true });

    const start = performance.now();
    let raf = requestAnimationFrame(function loop(now) {
      const time = Math.max(0, now - start) / 1000;
      scene.frame(time);
      setPlaced(placedCount(time));
      if (time >= LEAVE_AT) setPhase((p) => (p === "off" ? p : "leaving"));
      else if (time >= ASSEMBLED_AT) setPhase((p) => (p === "play" ? "done" : p));
      raf = requestAnimationFrame(loop);
    });
    const size = new ResizeObserver(() => scene.resize());
    size.observe(canvas.current);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPhase((p) => (p === "off" ? p : "leaving"));
      if (e.key === "Tab") {
        e.preventDefault(); // the only control is the skip button
        skip.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(raf);
      size.disconnect();
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  // the page under the intro does not scroll until the intro starts to fade
  useEffect(() => {
    if (phase !== "play" && phase !== "done") return;
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.documentElement.style.overflow = "";
    };
  }, [phase]);

  useEffect(() => {
    if (phase !== "leaving") return;
    const timer = setTimeout(() => {
      setPhase("off");
      opener.current?.focus({ preventScroll: true });
      opener.current = null;
    }, TIMING.fade * 1000);
    return () => clearTimeout(timer);
  }, [phase]);

  if (!open) return null;

  return (
    <div ref={root} className={`intro ${phase === "leaving" ? "leaving" : ""}`} role="dialog" tabIndex={-1} aria-modal="true" aria-label={t.label} data-testid="intro">
      <noscript>
        <style>{".intro{display:none}.circuit-tree *{animation:none!important}"}</style>
      </noscript>
      <canvas ref={canvas} aria-hidden="true" />
      <button ref={skip} type="button" className="intro-skip" onClick={() => setPhase("leaving")}>
        {t.skip} <span aria-hidden="true">→</span>
      </button>
      {phase === "play" ? (
        <p className="intro-caption">
          <span>
            {t.building} {placed} / {FLYING}
          </span>
        </p>
      ) : (
        <div className="intro-title">
          <strong>{dict.home.landing.cardBrand}</strong>
          <span>{t.ready}</span>
        </div>
      )}
    </div>
  );
}

/** Plays the intro again (footer of the guest home page). Passes itself on to get the focus back: Safari does not focus a clicked button. */
export function IntroReplay() {
  const dict = useDict();
  const t = dict.home.intro;
  return (
    <button type="button" className="intro-replay" onClick={(e) => window.dispatchEvent(new CustomEvent(PLAY_EVENT, { detail: e.currentTarget }))}>
      {t.replay}
    </button>
  );
}
