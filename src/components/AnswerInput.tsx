"use client";

import { useDict } from "@/i18n/client";
import { ItemImage, type ItemBodyData, type OptionData } from "./ItemBody";

type Response = { choice?: string; choices?: string[]; pairs?: Record<string, string> } | null;

type Props = {
  type: string;
  body: ItemBodyData;
  options: OptionData[];
  value: Response;
  disabled?: boolean;
  onChange: (value: Response) => void;
};

function OptionContent({ option }: { option: OptionData }) {
  return (
    <span className="option-content" lang="kk">
      <strong>{option.id})</strong> {option.text}
      {option.images?.map((src) => <ItemImage key={src} src={src} />)}
    </span>
  );
}

function short(text: string) {
  return text.length > 60 ? `${text.slice(0, 57)}…` : text;
}

/** Answer controls for the four UNT item types. */
export function AnswerInput({ type, body, options, value, disabled, onChange }: Props) {
  const dict = useDict();
  if (type === "single" || type === "context") {
    return (
      <div className="options" role="radiogroup">
        <p className="muted" style={{ margin: 0 }}>{dict.test.chooseOne}</p>
        {options.map((o) => {
          const selected = value?.choice === o.id;
          return (
            <label key={o.id} className={`option ${selected ? "selected" : ""}`}>
              <input
                type="radio"
                checked={selected}
                disabled={disabled}
                onChange={() => onChange({ choice: o.id })}
              />
              <OptionContent option={o} />
            </label>
          );
        })}
      </div>
    );
  }

  if (type === "multiple") {
    const chosen = new Set(value?.choices ?? []);
    return (
      <div className="options">
        <p className="muted" style={{ margin: 0 }}>{dict.test.chooseMany}</p>
        {options.map((o) => {
          const selected = chosen.has(o.id);
          return (
            <label key={o.id} className={`option ${selected ? "selected" : ""}`}>
              <input
                type="checkbox"
                checked={selected}
                disabled={disabled}
                onChange={() => {
                  const next = new Set(chosen);
                  if (selected) next.delete(o.id);
                  else next.add(o.id);
                  onChange({ choices: [...next].sort() });
                }}
              />
              <OptionContent option={o} />
            </label>
          );
        })}
      </div>
    );
  }

  // matching: the answer options are listed once, each left item picks one of them
  const pairs = value?.pairs ?? {};
  return (
    <div>
      <p className="muted">{dict.test.matchHint}</p>
      <div className="match-options">
        {options.map((o) => (
          <div key={o.id} className="match-option">
            <OptionContent option={o} />
          </div>
        ))}
      </div>
      {(body.left ?? []).map((l) => (
        <div key={l.id} className="match-row">
          <div className="match-left" lang="kk">
            <strong>{l.id}.</strong> {l.text}
            {l.code && <pre className="code">{l.code}</pre>}
            {l.images?.map((src) => <ItemImage key={src} src={src} />)}
          </div>
          <select
            aria-label={`${l.id}`}
            value={pairs[l.id] ?? ""}
            disabled={disabled}
            onChange={(e) => onChange({ pairs: { ...pairs, [l.id]: e.target.value } })}
          >
            <option value="">{dict.test.choose}</option>
            {options.map((o) => (
              <option key={o.id} value={o.id} lang="kk">
                {o.id}) {short(o.text)}
              </option>
            ))}
          </select>
        </div>
      ))}
    </div>
  );
}
