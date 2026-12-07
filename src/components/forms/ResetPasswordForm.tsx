"use client";

import { useActionState } from "react";
import { kk } from "@/i18n/kk";
import { resetPasswordAction, type FormState } from "@/modules/auth/actions";
import { Field } from "./Field";

export function ResetPasswordForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(resetPasswordAction, {});
  return (
    <form action={action} className="form">
      {(state.errors?.form || state.errors?.token) && (
        <div className="notice" role="alert">
          {state.errors.form ?? state.errors.token}
        </div>
      )}
      <input type="hidden" name="token" value={token} />
      <Field label={kk.account.newPassword} name="next" type="password" autoComplete="new-password" hint={kk.auth.passwordHint} error={state.errors?.next} />
      <Field label={kk.account.repeatPassword} name="repeat" type="password" autoComplete="new-password" error={state.errors?.repeat} />
      <button className="btn btn-block" disabled={pending}>
        {kk.auth.resetSubmit}
      </button>
    </form>
  );
}
