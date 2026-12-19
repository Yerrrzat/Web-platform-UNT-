import Link from "next/link";
import { IntroReplay } from "@/components/intro/Intro";
import { getDict } from "@/i18n/server";
import { CircuitTree } from "./CircuitTree";

export type LandingFacts = {
  freeVersions: number;
  itemsPerVersion: number;
  maxScore: number;
  minutes: number;
  monthly: string;
  untilUnt: string;
};

/** Glossy globe of the mock-ups (decorative). */
function Globe({ id, size, ring }: { id: string; size: number; ring?: boolean }) {
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden="true" className="lp-globe">
      <defs>
        <radialGradient id={id} cx=".35" cy=".3" r=".75">
          <stop offset="0" stopColor="#e6f3ff" />
          <stop offset=".45" stopColor="#3f8bea" />
          <stop offset="1" stopColor="#0f2a6a" />
        </radialGradient>
      </defs>
      {ring && <circle cx="50" cy="50" r="46" fill="#f6f9fd" />}
      <circle cx="50" cy="50" r={ring ? 40 : 44} fill={`url(#${id})`} />
      <path
        d="M20 40c14-6 22 8 34 2s20-12 30-4M24 66c12-4 20 4 30 0s18-6 26 0"
        stroke="#9fe3b5"
        strokeWidth="7"
        strokeLinecap="round"
        fill="none"
        opacity=".85"
      />
      {ring && <ellipse cx="36" cy="28" rx="12" ry="6" fill="#ffffff" opacity=".5" />}
    </svg>
  );
}

const WHO_ICONS = [
  "M2 9l10-5 10 5-10 5zM6 11v5c3 2 9 2 12 0v-5",
  "M5 4h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM8 20h8M12 16v4",
  "M7 3h10a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM11 18h2",
];

/** Guest home page after the Home mock-up: circuit tree, glass cards, white wave, dark block, audiences. */
export async function GuestLanding({ facts }: { facts: LandingFacts }) {
  const dict = await getDict();
  const l = dict.home.landing;
  const h = dict.home;
  return (
    <div className="lp">
      <div className="lp-top">
      <section className="lp-stage">
        <div className="lp-watermark" aria-hidden="true">
          {l.watermark}
        </div>
        <div className="lp-tree">
          <CircuitTree label={l.treeLabel} />
        </div>

        <div className="lp-glass">
          <Globe id="lp-globe-a" size={84} />
          {facts.freeVersions > 0 ? (
            <>
              <strong>{l.freeTitle(facts.freeVersions)}</strong>
              <p>{l.freeText}</p>
              <Link href="/register" className="lp-link">
                {l.freeLink} <span aria-hidden="true">→</span>
              </Link>
            </>
          ) : (
            <>
              <strong>{l.demoTitle}</strong>
              <p>{l.demoText}</p>
              <Link href="/demo" className="lp-link">
                {l.demoLink} <span aria-hidden="true">→</span>
              </Link>
            </>
          )}
        </div>

        <div className="lp-side">
          <div className="lp-pill">
            <span className="lp-dots" aria-hidden="true">
              <span />
              <span />
              <span />
            </span>
            <span>
              <strong>{l.bankA}</strong>
              <small>{l.bankB}</small>
            </span>
          </div>
          <div className="lp-card" aria-hidden="true">
            <div className="lp-card-top">
              <span className="lp-card-brand">{l.cardBrand}</span>
              <span className="lp-card-badge">{l.cardBadge}</span>
            </div>
            <span className="lp-card-chip" />
            <div className="lp-card-bottom">
              <span>{l.cardItems(facts.itemsPerVersion, facts.maxScore)}</span>
              <strong>{l.cardTime(facts.minutes)}</strong>
            </div>
          </div>
        </div>
      </section>

      <section className="lp-wave" data-testid="demo-cta">
        <div className="lp-wave-intro">
          <span className="lp-dots-2" aria-hidden="true">
            <span />
            <span />
          </span>
          <p>{l.intro}</p>
          <Link href="/start" className="lp-caps">
            {l.allVersions} <span aria-hidden="true">→</span>
          </Link>
        </div>
        <div className="lp-wave-center">
          <Link href="/demo" className="lp-outline-btn">
            {dict.demo.cta} <span aria-hidden="true">⟶</span>
          </Link>
          <h1 className="lp-slogan">
            {l.sloganA}
            <br />
            {l.sloganB}
          </h1>
        </div>
        <div className="lp-wave-demo">
          <span className="lp-tag">{l.demoTag}</span>
          <div className="lp-big">
            <span className="lp-big-num">{l.demoCount}</span>
            <span>{l.demoCountText}</span>
          </div>
          <div className="lp-wave-links">
            <Link href="/register" className="lp-caps">
              {l.register} <span aria-hidden="true">→</span>
            </Link>
            <Link href="/login" className="lp-caps">
              {l.login}
            </Link>
          </div>
        </div>
      </section>
      </div>

      <section className="lp-section">
        <h2 className="lp-h2">{h.howTitle}</h2>
        <div className="feature-row">
          {h.howSteps.map((c, i) => (
            <article key={c.title} className="feature-card">
              <span className="step-num mono">0{i + 1}</span>
              <h3>{c.title}</h3>
              <p className="muted">{c.text}</p>
            </article>
          ))}
        </div>
        <div className="feature-row">
          {h.guestCards.map((c) => (
            <article key={c.title} className="feature-card">
              <h3>{c.title}</h3>
              <p className="muted">{c.text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="lp-dark">
        <div className="lp-dark-globe">
          <Globe id="lp-globe-b" size={180} ring />
        </div>
        <h2>
          {l.darkTitleA}
          <br />
          {l.darkTitleB}
        </h2>
        <p>
          {l.darkFree(facts.freeVersions)} {l.darkPaid(facts.monthly, facts.untilUnt)}
        </p>
        <Link href="/register" className="lp-outline-btn on-dark">
          {l.start} <span aria-hidden="true">⟶</span>
        </Link>
      </section>

      <section className="lp-section">
        <h2 className="lp-h2 center">{l.whoTitle}</h2>
        <div className="lp-who">
          {l.who.map((c, i) => (
            <article key={c.title} className="lp-who-card">
              <span className={`lp-who-icon i${i}`} aria-hidden="true">
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d={WHO_ICONS[i]} />
                </svg>
              </span>
              <h3>{c.title}</h3>
              <p className="muted">{c.text}</p>
            </article>
          ))}
        </div>
      </section>

      <footer className="lp-footer">
        <span>{l.footerA}</span>
        <IntroReplay />
        <span>{l.footerB}</span>
      </footer>
    </div>
  );
}
