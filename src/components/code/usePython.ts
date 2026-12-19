"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Dictionary } from "@/i18n";
import { RUN_TIMEOUT_MS, splitOutput, type Line } from "@/modules/code/panel";

export type PyStatus = "off" | "loading" | "ready" | "running" | "error";

type Msg =
  | { type: "ready" }
  | { type: "load-error"; message: string }
  | { type: "out"; id: number; kind: "out" | "err"; text: string }
  | { type: "done"; id: number; ok: boolean };

/**
 * Python in a Web Worker (public/py-worker.mjs + Pyodide from /pyodide).
 * The worker starts on the first use; a run over the time limit kills it and a new one is started.
 */
export function usePython(onLines: (lines: Line[]) => void, t: Dictionary["code"]) {
  const [status, setStatus] = useState<PyStatus>("off");
  const worker = useRef<Worker | null>(null);
  const runId = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const loaded = useRef(false);
  const emit = useRef(onLines);
  emit.current = onLines;
  const text = useRef(t);
  text.current = t;

  const start = useCallback(() => {
    if (worker.current) return worker.current;
    setStatus("loading");
    const w = new Worker("/py-worker.mjs", { type: "module" });
    w.onmessage = ({ data }: MessageEvent<Msg>) => {
      if (data.type === "ready") {
        loaded.current = true;
        setStatus((s) => (s === "loading" ? "ready" : s));
      }
      else if (data.type === "load-error") {
        setStatus("error");
        emit.current([{ kind: "err", text: text.current.loadErrorRetry }]);
      } else if (data.type === "out" && data.id === runId.current) emit.current(splitOutput(data.kind, data.text));
      else if (data.type === "done" && data.id === runId.current) {
        if (timer.current) clearTimeout(timer.current);
        setStatus("ready");
      }
    };
    w.onerror = () => {
      setStatus("error");
      emit.current([{ kind: "err", text: text.current.loadErrorRetry }]);
    };
    worker.current = w;
    return w;
  }, []);

  const stop = useCallback(() => {
    worker.current?.terminate();
    worker.current = null;
    loaded.current = false;
    setStatus("off");
  }, []);

  const run = useCallback(
    (code: string, stdin: string) => {
      const w = start();
      const id = ++runId.current;
      setStatus("running");
      w.postMessage({ id, code, stdin });
      if (timer.current) clearTimeout(timer.current);
      // the first run also waits for Python to load (about 10 MB), so it gets more time
      const limit = RUN_TIMEOUT_MS + (loaded.current ? 0 : 45_000);
      timer.current = setTimeout(() => {
        if (runId.current !== id) return;
        emit.current([{ kind: "err", text: text.current.timeout(RUN_TIMEOUT_MS / 1000) }]);
        stop();
      }, limit);
    },
    [start, stop],
  );

  useEffect(
    () => () => {
      worker.current?.terminate();
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  return { status, start, run };
}
