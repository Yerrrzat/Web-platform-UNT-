import Link from "next/link";
import { ResetPasswordForm } from "@/components/forms/ResetPasswordForm";
import { kk } from "@/i18n/kk";

export const dynamic = "force-dynamic";

/** New password from the emailed link (FR-02). The token is checked when the form is sent. */
export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return (
    <div className="card form-card">
      <h1 style={{ marginTop: 0 }}>{kk.auth.resetTitle}</h1>
      {token ? (
        <ResetPasswordForm token={token} />
      ) : (
        <>
          <div className="notice">{kk.auth.resetNoToken}</div>
          <Link href="/forgot-password">{kk.auth.forgotSubmit}</Link>
        </>
      )}
    </div>
  );
}
