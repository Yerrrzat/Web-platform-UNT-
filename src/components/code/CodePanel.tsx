"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useDict } from "@/i18n/client";
import { appendLines, readDraft, writeDraft, type Line } from "@/modules/code/panel";
import { CodeEditor } from "./CodeEditor";
import { usePython } from "./usePython";

/** Opens the panel from anywhere on the page, e.g. "run the code of this question". */
export const OPEN_EVENT = "python:open";
export type OpenDetail = { code: string; key: string };

export function openPython(detail: OpenDetail) {
  window.dispatchEvent(new CustomEvent<OpenDetail>(OPEN_EVENT, { detail }));
}

const storage = () => window.localStorage;

/**
 * Python editor with a run button and the output, executed in the browser (Pyodide).
 * "floating": a button in the corner opens a side panel (practice, mistakes, review).
 * "inline": the panel is part of the page (the /python sandbox).
 */
export function CodePanel({
  draftKey,
  questionCode = null,
  mode = "floating",
}: {
  draftKey: string;
  questionCode?: string | null;
  mode?: "floating" | "inline";
}) {
  const dict = useDict();
  const t = dict.code;
  const starter = `# ${t.starter}\nprint(2 + 2)\n`;
  const [open, setOpen] = useState(mode === "inline");
  const [key, setKey] = useState(draftKey);
  const [code, setCode] = useState<string>(starter);
  const [version, setVersion] = useState(0);
  const [stdin, setStdin] = useState("");
  const [log, setLog] = useState<Line[]>([]);
  const [unsaved, setUnsaved] = useState(false);
  const out = useRef<HTMLDivElement>(null);
  const addLines = useCallback((lines: Line[]) => setLog((l) => appendLines(l, lines)), []);
  const py = usePython(addLines, t);
  const startPython = py.start;

  const load = useCallback((k: string, fallback: string | null) => {
    setKey(k);
    setCode(readDraft(storage, k) ?? fallback ?? starter);
    setVersion((v) => v + 1);
  }, [starter]);

  // a new question (practice "next") brings its own draft
  useEffect(() => {
    load(draftKey, null);
  }, [draftKey, load]);

  useEffect(() => {
    const onOpen = (e: Event) => {
      const { code: c, key: k } = (e as CustomEvent<OpenDetail>).detail;
      setKey(k);
      setCode(readDraft(storage, k) ?? c);
      setVersion((v) => v + 1);
      setOpen(true);
    };
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_EVENT, onOpen);
  }, []);

  // start loading Python as soon as the panel is opened, not on the first run
  useEffect(() => {
    if (open) startPython();
  }, [open, startPython]);

  useEffect(() => {
    out.current?.scrollTo({ top: out.current.scrollHeight });
  }, [log]);

  useEffect(() => {
    if (mode !== "floating" || !open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [mode, open]);

  function edit(v: string) {
    setCode(v);
    setUnsaved(!writeDraft(storage, key, v));
  }

  function run() {
    setLog((l) => appendLines(l, [{ kind: "in", text: "▶ python main.py" }]));
    py.run(code, stdin);
  }

  function useQuestionCode() {
    if (!questionCode) return;
    setCode(questionCode);
    writeDraft(storage, key, questionCode);
    setVersion((v) => v + 1);
  }

  const busy = py.status === "running" || py.status === "loading";
  const statusText = py.status === "loading" ? t.loading : py.status === "running" ? t.running : py.status === "error" ? t.loadError : "";

  const panel = (
    <section
      className={`code-panel ${mode} ${open ? "open" : ""}`}
      aria-label={t.title}
      data-testid="code-panel"
      inert={mode === "floating" && !open ? true : undefined}
    >
      <header className="code-head">
        <strong>Python</strong>
        <span className="code-status" role="status">
          {statusText}
        </span>
        <button type="button" className="code-run" onClick={run} disabled={busy}>
          ▶ {t.run}
        </button>
        {mode === "floating" && (
          <button type="button" className="code-close" onClick={() => setOpen(false)} aria-label={t.close}>
            ✕
          </button>
        )}
      </header>
      <div className="code-tools">
        {questionCode && (
          <button type="button" className="link-button small" onClick={useQuestionCode}>
            ⇩ {t.fromQuestion}
          </button>
        )}
        <button type="button" className="link-button small" onClick={() => setLog([])}>
          {t.clear}
        </button>
        {unsaved && <span className="small code-warn">{t.unsaved}</span>}
      </div>
      <div className="code-editor-wrap">
        <CodeEditor key={`${key}:${version}`} value={code} label={t.editor} onChange={edit} />
      </div>
      <details className="code-stdin">
        <summary>{t.stdin}</summary>
        <textarea value={stdin} onChange={(e) => setStdin(e.target.value)} rows={3} placeholder={t.stdinHint} aria-label={t.stdin} />
      </details>
      <div className="code-out" ref={out} role="log" aria-live="polite" data-testid="code-output">
        {log.length === 0 ? (
          <p className="code-hint">{t.hint}</p>
        ) : (
          log.map((l, i) => (
            <div key={i} className={`code-line ${l.kind}`}>
              {l.text || " "}
            </div>
          ))
        )}
      </div>
    </section>
  );

  if (mode === "inline") return panel;
  return (
    <>
      {!open && (
        <button type="button" className="code-fab" onClick={() => setOpen(true)} data-testid="code-fab">
          ‹/› Python
        </button>
      )}
      {panel}
    </>
  );
}

/** Small button next to a question: opens the panel with this question's code. */
export function RunQuestionButton({ code, draftKey }: { code: string; draftKey: string }) {
  const dict = useDict();
  return (
    <button type="button" className="link-button small" onClick={() => openPython({ code, key: draftKey })}>
      ‹/› {dict.code.runQuestion}
    </button>
  );
}
