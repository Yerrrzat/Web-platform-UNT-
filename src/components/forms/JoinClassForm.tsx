"use client";

import { useActionState } from "react";
import { useDict } from "@/i18n/client";
import { joinClassAction, type ClassFormState } from "@/modules/classes/actions";

/** A student enters the 6-character code from the teacher. */
export function JoinClassForm({ initialCode = "" }: { initialCode?: string }) {
  const dict = useDict();
  const [state, action, pending] = useActionState<ClassFormState, FormData>(joinClassAction, {});
  const t = dict.join;
  const messages: Record<string, string> = { bad_code: t.badCode, not_found: t.notFound, teacher_cannot_join: t.teacher };
  return (
    <form action={action} className="inline-form">
      <div className="field">
        <label htmlFor="code">{t.code}</label>
        <input id="code" name="code" defaultValue={initialCode} maxLength={8} autoComplete="off" style={{ textTransform: "uppercase", letterSpacing: "0.15em" }} required />
      </div>
      <button className="btn" disabled={pending}>
        {t.submit}
      </button>
      {state.error && (
        <p className="field-error" role="alert" style={{ flexBasis: "100%" }}>
          {messages[state.error] ?? state.error}
        </p>
      )}
      {state.joined && (
        <p className="success" role="status" style={{ flexBasis: "100%" }}>
          {t.joined} {state.joined}
        </p>
      )}
    </form>
  );
}
