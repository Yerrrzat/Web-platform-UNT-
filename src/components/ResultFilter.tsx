"use client";

import { useState } from "react";
import { kk } from "@/i18n/kk";

/** "All items / only mistakes" switch above the item review (drill results page). */
export function ResultFilter({ children }: { children: React.ReactNode }) {
  const [only, setOnly] = useState<"all" | "wrong">("all");
  return (
    <>
      <div className="pill-group" role="group" aria-label={kk.results.filterLabel}>
        {(
          [
            ["all", kk.results.filterAll],
            ["wrong", kk.results.filterWrong],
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
