"use client";

import { useState } from "react";
import { useDict } from "@/i18n/client";

/** "All items / only mistakes" switch above the item review (drill results page). */
export function ResultFilter({ children }: { children: React.ReactNode }) {
  const dict = useDict();
  const [only, setOnly] = useState<"all" | "wrong">("all");
  return (
    <>
      <div className="pill-group" role="group" aria-label={dict.results.filterLabel}>
        {(
          [
            ["all", dict.results.filterAll],
            ["wrong", dict.results.filterWrong],
          ] as const
        ).map(([id, label]) => (
          <button key={id} type="button" className="pill" aria-pressed={only === id} onClick={() => setOnly(id)}>
            {label}
          </button>
        ))}
      </div>
      <div className={`result-list ${only === "wrong" ? "only-wrong" : ""}`}>{children}</div>
    </>
  );
}
