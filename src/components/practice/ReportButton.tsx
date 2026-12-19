"use client";

import { useState } from "react";
import { useDict } from "@/i18n/client";
import { reportAction } from "@/modules/practice/actions";

/** "There is a mistake in this item" (FR-18). */
export function ReportButton({ itemId }: { itemId: string }) {
  const dict = useDict();
  const t = dict.report;
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | string>("idle");

  if (state === "sent") return <p className="small success-text" role="status">{t.sent}</p>;
  if (!open) {
    return (
      <button type="button" className="link-button small" onClick={() => setOpen(true)}>
        ⚑ {t.button}
      </button>
    );
  }

  async function send() {
    if (text.trim().length < 5) return setState(t.tooShort);
    setState("sending");
    const r = await reportAction(itemId, text);
    if ("ok" in r) setState("sent");
    else setState(r.error === "too_short" ? t.tooShort : r.error === "too_many" ? t.tooMany : t.error);
  }

  return (
    <div className="report-box">
      <textarea
        aria-label={t.button}
        value={text}
        maxLength={1000}
        rows={3}
        placeholder={t.placeholder}
        onChange={(e) => setText(e.target.value)}
      />
      {state !== "idle" && state !== "sending" && <p className="field-error">{state}</p>}
      <div className="row-tight">
        <button type="button" className="btn btn-small" disabled={state === "sending"} onClick={send}>
          {t.send}
        </button>
        <button type="button" className="btn btn-small btn-secondary" onClick={() => setOpen(false)}>
          {t.cancel}
        </button>
      </div>
    </div>
  );
}
