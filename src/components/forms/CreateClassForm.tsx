"use client";

import { useActionState } from "react";
import { useDict } from "@/i18n/client";
import { createClassAction, type ClassFormState } from "@/modules/classes/actions";

export function CreateClassForm() {
  const dict = useDict();
  const [state, action, pending] = useActionState<ClassFormState, FormData>(createClassAction, {});
  const t = dict.teacher;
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
