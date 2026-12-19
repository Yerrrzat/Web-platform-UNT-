import { splitOutput, RUN_TIMEOUT_MS, type Line } from "./panel";

export type PyStatus = "off" | "loading" | "ready" | "running" | "error";

/** Python is about 10 MB, so a slow connection gets two minutes before we give up. */
export const LOAD_TIMEOUT_MS = 120_000;

type Msg =
  | { type: "ready" }
  | { type: "load-error"; message: string }
  | { type: "out"; id: number; kind: "out" | "err"; text: string }
  | { type: "done"; id: number; ok: boolean };

export type RunnerTexts = { loadErrorRetry: string; cut: string; timeout: (seconds: number) => string };

type Options = {
  createWorker: () => Worker;
  onStatus: (status: PyStatus) => void;
  onLines: (lines: Line[]) => void;
  texts: () => RunnerTexts;
};

/**
 * Owns the Python worker. A worker that was stopped or failed to load is always dropped,
 * so the next start() or run() makes a new one and never waits for a dead worker.
 */
export class PythonRunner {
  private worker: Worker | null = null;
  private loaded = false;
  private waiting = false; // a run was asked for before Python was loaded
  private runId = 0;
  private loadTimer: ReturnType<typeof setTimeout> | undefined;
  private runTimer: ReturnType<typeof setTimeout> | undefined;

  constructor(private readonly o: Options) {}

  start() {
    if (this.worker) return this.worker;
    const w = this.o.createWorker();
    this.worker = w;
    this.o.onStatus("loading");
    this.loadTimer = setTimeout(() => this.fail(), LOAD_TIMEOUT_MS);
    w.onmessage = ({ data }: MessageEvent<Msg>) => {
      if (this.worker === w) this.receive(data);
    };
    w.onerror = () => {
      if (this.worker === w) this.fail();
    };
    return w;
  }

  run(code: string, stdin: string) {
    const w = this.start();
    w.postMessage({ id: ++this.runId, code, stdin, cut: this.o.texts().cut });
    if (this.loaded) this.countRun();
    else this.waiting = true;
  }

  /** Stops the worker and its timers. The runner can be started again. */
  dispose() {
    this.worker?.terminate();
    this.worker = null;
    this.loaded = false;
    this.waiting = false;
    clearTimeout(this.loadTimer);
    clearTimeout(this.runTimer);
  }

  private receive(data: Msg) {
    if (data.type === "ready") {
      this.loaded = true;
      clearTimeout(this.loadTimer);
      if (this.waiting) this.countRun();
      else this.o.onStatus("ready");
    } else if (data.type === "load-error") this.fail();
    else if (data.id !== this.runId) return;
    else if (data.type === "out") this.o.onLines(splitOutput(data.kind, data.text));
    else {
      clearTimeout(this.runTimer);
      this.o.onStatus("ready");
    }
  }

  /** The time limit of a run starts when Python is loaded, so a slow download does not use it up. */
  private countRun() {
    this.waiting = false;
    this.o.onStatus("running");
    clearTimeout(this.runTimer);
    this.runTimer = setTimeout(() => {
      this.dispose();
      this.o.onLines([{ kind: "err", text: this.o.texts().timeout(RUN_TIMEOUT_MS / 1000) }]);
      this.o.onStatus("off");
    }, RUN_TIMEOUT_MS);
  }

  private fail() {
    this.dispose();
    this.o.onLines([{ kind: "err", text: this.o.texts().loadErrorRetry }]);
    this.o.onStatus("error");
  }
}
