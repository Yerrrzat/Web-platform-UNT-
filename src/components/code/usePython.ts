"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Dictionary } from "@/i18n";
import type { Line } from "@/modules/code/panel";
import { PythonRunner, type PyStatus } from "@/modules/code/runner";

/**
 * Python in a Web Worker (public/py-worker.mjs + Pyodide from /pyodide).
 * The worker starts on the first use; a run over the time limit kills it and a new one is started.
 */
export function usePython(onLines: (lines: Line[]) => void, t: Dictionary["code"]) {
  const [status, setStatus] = useState<PyStatus>("off");
  const emit = useRef(onLines);
  emit.current = onLines;
  const text = useRef(t);
  text.current = t;
  const [runner] = useState(
    () =>
      new PythonRunner({
        createWorker: () => new Worker("/py-worker.mjs", { type: "module" }),
        onStatus: setStatus,
        onLines: (lines) => emit.current(lines),
        texts: () => text.current,
      }),
  );

  // in development React mounts a component twice: dispose() must leave the runner ready for a new start
  useEffect(() => () => runner.dispose(), [runner]);

  const start = useCallback(() => void runner.start(), [runner]);
  const run = useCallback((code: string, stdin: string) => runner.run(code, stdin), [runner]);
  return { status, start, run };
}
