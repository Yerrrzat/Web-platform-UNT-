"use client";

import { AnswerInput } from "@/components/AnswerInput";
import { ItemBody, type ItemBodyData, type OptionData } from "@/components/ItemBody";
import { useDict } from "@/i18n/client";
import type { CheckResult } from "@/modules/practice/service";
import { ReportButton } from "./ReportButton";

export type Response = { choice?: string; choices?: string[]; pairs?: Record<string, string> } | null;

export type ShownItem = { id: string; type: string; body: unknown; options: unknown; maxPoints: number };

/** One item with its answer controls and, after the check, the verdict, the key and the explanation. */
export function CheckedItem({
  item,
  value,
  onChange,
  result,
  canReport,
}: {
  item: ShownItem;
  value: Response;
  onChange: (v: Response) => void;
  result: CheckResult | null;
  canReport: boolean;
}) {
  const dict = useDict();
  const t = dict.practice;
  return (
    <>
      <ItemBody body={item.body as ItemBodyData} />
      <AnswerInput type={item.type} body={item.body as ItemBodyData} options={item.options as OptionData[]} value={value} disabled={Boolean(result)} onChange={onChange} />
      {result && (
        <div className={`result-item ${result.status}`} data-testid="check-result" style={{ marginTop: 14 }}>
          <span className={`status ${result.status}`}>
            {t[result.status]} · {result.points}/{result.maxPoints} {t.points(result.maxPoints)}
          </span>
          <div className="answer-grid" style={{ marginTop: 10 }}>
            <span className="muted">{t.correctAnswer}</span>
            <strong lang="kk">{result.correctText}</strong>
            <span className="muted">{t.explanation}</span>
            <span lang="kk">{result.explanation}</span>
          </div>
          {canReport && (
            <div style={{ marginTop: 8 }}>
              <ReportButton itemId={item.id} />
            </div>
          )}
        </div>
      )}
    </>
  );
}

export function isAnswered(v: Response) {
  return Boolean(v && (v.choice || v.choices?.length || (v.pairs && Object.values(v.pairs).some(Boolean))));
}
