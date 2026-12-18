"use client";

import { useActionState } from "react";
import { kk } from "@/i18n/kk";
import { createClassAction, type ClassFormState } from "@/modules/classes/actions";

export function CreateClassForm() {
  const [state, action, pending] = useActionState<ClassFormState, FormData>(createClassAction, {});
  const t = kk.teacher;
  return (
    <form action={action} className="inline-form">
      <div className="field">
        <label htmlFor="name">{t.className}</label>
        <input id="name" name="name" placeholder={t.classNamePlaceholder} maxLength={60} required />
      </div>
      <button className="btn" disabled={pending}>
        {t.create}
      </button>
      {state.error && (
        <p className="field-error" style={{ flexBasis: "100%" }}>
          {t.badName}
        </p>
      )}
    </form>
  );
}
