"use client";

import { useActionState } from "react";
import { useDict } from "@/i18n/client";
import { LOCALE_NAMES, LOCALES } from "@/i18n/locale";
import { updateProfileAction, type FormState } from "@/modules/auth/actions";
import { Field, GradeSelect } from "./Field";

export function ProfileForm({
  displayName,
  grade,
  locale,
}: {
  displayName: string;
  grade: number | null;
  locale: string;
}) {
  const dict = useDict();
  const [state, action, pending] = useActionState<FormState, FormData>(updateProfileAction, {});
  const t = dict.account;
  return (
    <form action={action} className="form">
      {state.ok && <div className="success">{t.saved}</div>}
      <Field label={dict.auth.name} name="displayName" defaultValue={displayName} error={state.errors?.displayName} />
      <GradeSelect defaultValue={grade ? String(grade) : ""} error={state.errors?.grade} />
      <div className="field">
        <label htmlFor="locale">{t.language}</label>
        {/* the key: the switcher in the menu can change the language while this form is open */}
        <select key={locale} id="locale" name="locale" defaultValue={locale}>
          {LOCALES.map((l) => (
            <option key={l} value={l} lang={l}>
              {LOCALE_NAMES[l].name}
            </option>
          ))}
        </select>
      </div>
      <button className="btn" disabled={pending} style={{ alignSelf: "flex-start" }}>
        {t.save}
      </button>
    </form>
  );
}
