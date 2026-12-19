import { ForgotPasswordForm } from "@/components/forms/ForgotPasswordForm";
import { getDict } from "@/i18n/server";

/** Request a password reset link (FR-02). */
export default async function ForgotPasswordPage() {
  const dict = await getDict();
  return (
    <div className="card form-card">
      <h1 style={{ marginTop: 0 }}>{dict.auth.forgotTitle}</h1>
      <ForgotPasswordForm />
    </div>
  );
}
