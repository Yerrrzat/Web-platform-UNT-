import Link from "next/link";
import { CircuitTree } from "@/components/landing/CircuitTree";
import { kk } from "@/i18n/kk";

const t = kk.auth;

/** Login and registration after the Login mock-up: blue side panel, tabs and the form card. */
export function AuthLayout({ mode, next, children }: { mode: "login" | "register"; next?: string; children: React.ReactNode }) {
  const query = next ? `?next=${encodeURIComponent(next)}` : "";
  const side = t.side[mode];
  const tabs = [
    { mode: "login", href: `/login${query}`, label: kk.nav.login },
    { mode: "register", href: `/register${query}`, label: kk.nav.register },
  ];
  return (
    <div className="auth">
      <div className="auth-grid">
        <section className="auth-side" aria-labelledby="auth-side-title">
          <div className="auth-side-text">
            <p id="auth-side-title" className="auth-side-title">
              {side.title}
            </p>
            <p>{side.text}</p>
          </div>
          <div className="auth-tree" aria-hidden="true">
            <CircuitTree label={kk.home.landing.treeLabel} />
          </div>
          <ul className="auth-points">
            {t.side.points.map((p) => (
              <li key={p}>
                <span aria-hidden="true">✓</span> {p}
              </li>
            ))}
          </ul>
        </section>

        <div className="card auth-card">
          <nav className="auth-tabs" aria-label={t.tabsLabel}>
            {tabs.map((tab) => (
              <Link key={tab.mode} href={tab.href} aria-current={tab.mode === mode ? "page" : undefined}>
                {tab.label}
              </Link>
            ))}
          </nav>
          <h1>{mode === "login" ? t.loginTitle : t.registerTitle}</h1>
          {children}
          <Link href="/demo" className="auth-demo">
            <span>
              <strong>{kk.demo.homeTitle}</strong>
              <small>{kk.home.landing.demoText}</small>
            </span>
            <span className="auth-demo-go">
              {kk.home.landing.demoLink} <span aria-hidden="true">→</span>
            </span>
          </Link>
        </div>
      </div>
    </div>
  );
}
