import { ForgotPasswordForm } from "@/components/forms/ForgotPasswordForm";
import { kk } from "@/i18n/kk";

/** Request a password reset link (FR-02). */
export default function ForgotPasswordPage() {
  return (
    <div className="card form-card">
      <h1 style={{ marginTop: 0 }}>{kk.auth.forgotTitle}</h1>
      <ForgotPasswordForm />
    </div>
  );
}
