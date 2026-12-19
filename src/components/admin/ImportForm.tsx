"use client";

import { useActionState } from "react";
import { useDict } from "@/i18n/client";
import { importVersionAction, type ImportState } from "@/modules/content/actions";

/** Upload of a version file with its images (FR-14). Errors are listed by item number. */
export function ImportForm() {
  const dict = useDict();
  const [state, action, pending] = useActionState<ImportState, FormData>(importVersionAction, {});
  const t = dict.admin;
  return (
    <form action={action} className="form">
      {state.errors && state.errors.length > 0 && (
        <div className="notice" role="alert">
          <strong>{t.errorsTitle}</strong>
          <ul className="error-list">
            {state.errors.map((e, i) => (
              <li key={i}>
                {e.item === null ? t.fileError : `${t.itemError} ${e.item}`}: {e.message}
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="field">
        <label htmlFor="json">{t.jsonFile}</label>
        <input id="json" name="json" type="file" accept="application/json,.json" required />
      </div>
      <div className="field">
        <label htmlFor="images">{t.imagesFile}</label>
        <input id="images" name="images" type="file" accept="image/png,image/jpeg,image/gif" multiple />
      </div>
      <button className="btn" disabled={pending}>
        {pending ? dict.test.loading : t.submitImport}
      </button>
    </form>
  );
}
