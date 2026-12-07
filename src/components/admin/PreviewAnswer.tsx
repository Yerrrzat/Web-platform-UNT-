"use client";

import { AnswerInput } from "@/components/AnswerInput";
import type { ItemBodyData, OptionData } from "@/components/ItemBody";

type Key = string | string[] | Record<string, string>;

/** The answer controls exactly as the student sees them, read-only, with the correct answer selected. */
export function PreviewAnswer({ type, body, options, correct }: { type: string; body: ItemBodyData; options: OptionData[]; correct: Key }) {
  const value =
    typeof correct === "string"
      ? { choice: correct }
      : Array.isArray(correct)
        ? { choices: correct }
        : { pairs: correct };
  return <AnswerInput type={type} body={body} options={options} value={value} disabled onChange={() => {}} />;
}
