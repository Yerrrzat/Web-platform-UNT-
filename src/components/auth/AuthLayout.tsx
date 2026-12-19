import Link from "next/link";
import { CircuitTree } from "@/components/landing/CircuitTree";
import { getDict } from "@/i18n/server";

/** Login and registration after the Login mock-up: blue side panel, tabs and the form card. */
export async function AuthLayout({ mode, next, children }: { mode: "login" | "register"; next?: string; children: React.ReactNode }) {
  const dict = await getDict();
  const t = dict.auth;
  const query = next ? `?next=${encodeURIComponent(next)}` : "";
  const side = t.side[mode];
  const tabs = [
    { mode: "login", href: `/login${query}`, label: dict.nav.login },
    { mode: "register", href: `/register${query}`, label: dict.nav.register },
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
            <CircuitTree label={dict.home.landing.treeLabel} />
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
              <strong>{dict.demo.homeTitle}</strong>
              <small>{dict.home.landing.demoText}</small>
            </span>
            <span className="auth-demo-go">
              {dict.home.landing.demoLink} <span aria-hidden="true">→</span>
            </span>
          </Link>
        </div>
      </div>
    </div>
  );
}
