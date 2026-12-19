// Runs student Python code in a Web Worker with Pyodide (served from /pyodide).
// The page kills the worker if a run takes too long, so an endless loop cannot freeze the tab.
import { loadPyodide } from "/pyodide/pyodide.mjs";

const MAX_CHARS = 20000;

// Pyodide waits forever if one of its files does not download, so the page is told about it here
let loading = true;
const download = self.fetch.bind(self);
self.fetch = async (...args) => {
  try {
    const res = await download(...args);
    if (loading && !res.ok) throw new Error(`${res.status} ${res.url}`);
    return res;
  } catch (e) {
    if (loading) self.postMessage({ type: "load-error", message: String(e) });
    throw e;
  }
};

const ready = loadPyodide({ indexURL: "/pyodide/" }).then((py) => {
  loading = false;
  self.postMessage({ type: "ready" });
  return py;
});
ready.catch((e) => self.postMessage({ type: "load-error", message: String(e) }));

self.onmessage = async ({ data }) => {
  const { id, code, stdin, cut } = data;
  let py;
  try {
    py = await ready;
  } catch {
    return;
  }
  let size = 0;
  const send = (kind, text) => {
    if (size > MAX_CHARS) return;
    size += text.length;
    self.postMessage({ type: "out", id, kind, text: size > MAX_CHARS ? text.slice(0, 200) + `\n… ${cut}` : text });
  };
  const lines = String(stdin ?? "").split("\n");
  if (lines.length && lines[lines.length - 1] === "") lines.pop();
  py.setStdout({ batched: (s) => send("out", s) });
  py.setStderr({ batched: (s) => send("err", s) });
  // input() reads the lines the student typed in the "input" box, one per call
  py.setStdin({ stdin: () => (lines.length ? lines.shift() : undefined), autoEOF: true });
  const globals = py.globals.get("dict")();
  try {
    await py.runPythonAsync(code, { globals });
    self.postMessage({ type: "done", id, ok: true });
  } catch (e) {
    // keep the Python traceback, without the lines from Pyodide itself
    const all = String(e.message ?? e).split("\n");
    const start = all.findIndex((l) => l.includes('File "<exec>"'));
    const msg = (start >= 0 ? ["Traceback (most recent call last):", ...all.slice(start)] : all.slice(-3)).join("\n").trim();
    send("err", msg);
    self.postMessage({ type: "done", id, ok: false });
  } finally {
    globals.destroy();
  }
};
