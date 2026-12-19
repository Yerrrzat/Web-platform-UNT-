"use client";

import Link from "next/link";
import { useActionState } from "react";
import { useDict } from "@/i18n/client";
import { forgotPasswordAction, type FormState } from "@/modules/auth/actions";
import { Field } from "./Field";

export function ForgotPasswordForm() {
  const dict = useDict();
  const [state, action, pending] = useActionState<FormState, FormData>(forgotPasswordAction, {});
  const t = dict.auth;
  return (
    <form action={action} className="form">
      {state.ok ? <div className="success" role="status">{t.forgotSent}</div> : <p className="muted" style={{ margin: 0 }}>{t.forgotHint}</p>}
      <Field label={t.email} name="email" type="email" autoComplete="email" error={state.errors?.email} defaultValue={state.values?.email} />
      <button className="btn btn-block" disabled={pending}>
        {t.forgotSubmit}
      </button>
      <p className="muted small">
        <Link href="/login">{t.backToLogin}</Link>
      </p>
    </form>
  );
}
