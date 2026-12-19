"use client";

import { useActionState } from "react";
import { useDict } from "@/i18n/client";
import { resendVerificationAction, type FormState } from "@/modules/auth/actions";

/** Banner for a student whose email is not verified yet (FR-01). */
export function ResendVerificationForm() {
  const dict = useDict();
  const [state, action, pending] = useActionState<FormState, FormData>(resendVerificationAction, {});
  const t = dict.auth;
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
