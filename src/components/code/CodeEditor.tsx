"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Python editor (CodeMirror 6, loaded on demand). A plain textarea works while it loads
 * and stays if loading fails.
 */
export function CodeEditor({ value, label, onChange }: { value: string; label: string; onChange: (v: string) => void }) {
  const host = useRef<HTMLDivElement>(null);
  const fallback = useRef<HTMLTextAreaElement>(null);
  const [ready, setReady] = useState(false);
  const change = useRef(onChange);
  change.current = onChange;
  const initial = useRef(value);

  useEffect(() => {
    let view: import("@codemirror/view").EditorView | undefined;
    let gone = false;
    (async () => {
      const [{ EditorView, keymap, lineNumbers, highlightActiveLine }, { EditorState }, { defaultKeymap, history, historyKeymap, indentWithTab }, { syntaxHighlighting, indentUnit }, { classHighlighter }, { python }] =
        await Promise.all([
          import("@codemirror/view"),
          import("@codemirror/state"),
          import("@codemirror/commands"),
          import("@codemirror/language"),
          import("@lezer/highlight"),
          import("@codemirror/lang-python"),
        ]);
      if (gone || !host.current) return;
      view = new EditorView({
        parent: host.current,
        state: EditorState.create({
          doc: fallback.current?.value ?? initial.current,
          extensions: [
            lineNumbers(),
            highlightActiveLine(),
            history(),
            indentUnit.of("    "),
            syntaxHighlighting(classHighlighter),
            python(),
            keymap.of([indentWithTab, ...defaultKeymap, ...historyKeymap]),
            EditorView.contentAttributes.of({ "aria-label": label, spellcheck: "false" }),
            EditorView.updateListener.of((u) => {
              if (u.docChanged) change.current(u.state.doc.toString());
            }),
          ],
        }),
      });
      setReady(true);
    })().catch((e) => console.error("editor not loaded:", e));
    return () => {
      gone = true;
      view?.destroy();
    };
  }, [label]);

  return (
    <>
      <div ref={host} className="cm-host" style={{ display: ready ? "flex" : "none" }} data-testid="code-editor" />
      {!ready && (
        <textarea
          ref={fallback}
          className="cm-plain"
          aria-label={label}
          spellCheck={false}
          wrap="off"
          defaultValue={value}
          onChange={(e) => change.current(e.target.value)}
        />
      )}
    </>
  );
}
