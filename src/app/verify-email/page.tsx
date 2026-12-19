import Link from "next/link";
import { ResendVerificationForm } from "@/components/forms/ResendVerificationForm";
import { getDict } from "@/i18n/server";
import { verifyEmail } from "@/modules/auth/email-tokens";
import { getCurrentUser } from "@/modules/auth/session";

export const dynamic = "force-dynamic";

/** Opened from the verification email (FR-01). */
export default async function VerifyEmailPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const dict = await getDict();
  const { token } = await searchParams;
  const verified = token ? await verifyEmail(token) : null;
  const user = await getCurrentUser();
  const t = dict.auth;
  return (
    <div className="card form-card">
      <h1 style={{ marginTop: 0 }}>{t.verifyTitle}</h1>
      {verified || user?.emailVerifiedAt ? (
        <div className="success" role="status">
          {t.verifyOk}
        </div>
      ) : (
        <>
          <div className="notice">{t.verifyBad}</div>
          {user ? <ResendVerificationForm /> : <Link href="/login?next=/verify-email">{dict.nav.login}</Link>}
        </>
      )}
      <p>
        <Link className="btn" href="/">
          {t.toCatalogue}
        </Link>
      </p>
    </div>
  );
}
