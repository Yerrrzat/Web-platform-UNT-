"use client";

import { useActionState } from "react";
import { kk } from "@/i18n/kk";
import { resendVerificationAction, type FormState } from "@/modules/auth/actions";

/** Banner for a student whose email is not verified yet (FR-01). */
export function ResendVerificationForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(resendVerificationAction, {});
  const t = kk.auth;
  return (
    <form action={action} className="notice verify-banner" data-testid="verify-banner">
      <span>{state.ok ? t.verifySent : (state.errors?.form ?? t.verifyNeeded)}</span>
      {!state.ok && (
        <button className="btn btn-small" disabled={pending}>
          {t.verifyResend}
        </button>
      )}
    </form>
  );
}
