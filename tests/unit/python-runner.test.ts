import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RUN_TIMEOUT_MS } from "@/modules/code/panel";
import { LOAD_TIMEOUT_MS, PythonRunner, type PyStatus } from "@/modules/code/runner";

class FakeWorker {
  onmessage: ((e: { data: unknown }) => void) | null = null;
  onerror: (() => void) | null = null;
  postMessage = vi.fn();
  terminate = vi.fn();
  say(data: unknown) {
    this.onmessage?.({ data });
  }
}

function setup() {
  const workers: FakeWorker[] = [];
  const statuses: PyStatus[] = [];
  const lines: string[] = [];
  const runner = new PythonRunner({
    createWorker: () => {
      const w = new FakeWorker();
      workers.push(w);
      return w as unknown as Worker;
    },
    onStatus: (s) => statuses.push(s),
    onLines: (l) => lines.push(...l.map((x) => x.text)),
    texts: () => ({ loadErrorRetry: "not loaded", cut: "cut", timeout: (s) => `timeout ${s}` }),
  });
  return { runner, workers, lines, status: () => statuses.at(-1) };
}

describe("PythonRunner", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it("makes a new worker after dispose (React mounts twice in development)", () => {
    const { runner, workers, status } = setup();
    runner.start();
    runner.dispose();
    runner.start();
    expect(workers).toHaveLength(2);
    expect(workers[0].terminate).toHaveBeenCalled();
    workers[0].say({ type: "ready" });
    expect(status()).toBe("loading");
    workers[1].say({ type: "ready" });
    expect(status()).toBe("ready");
  });

  it("can run again after Python did not load", () => {
    const { runner, workers, lines, status } = setup();
    runner.start();
    workers[0].say({ type: "load-error", message: "404" });
    expect(status()).toBe("error");
    expect(lines).toEqual(["not loaded"]);

    runner.run("print(1)", "");
    expect(workers).toHaveLength(2);
    workers[1].say({ type: "ready" });
    expect(status()).toBe("running");
    workers[1].say({ type: "out", id: 1, kind: "out", text: "1" });
    workers[1].say({ type: "done", id: 1, ok: true });
    expect(status()).toBe("ready");
    expect(lines).toEqual(["not loaded", "1"]);
  });

  it("does not wait forever for Python to load", () => {
    const { runner, workers, status } = setup();
    runner.start();
    vi.advanceTimersByTime(LOAD_TIMEOUT_MS);
    expect(status()).toBe("error");
    expect(workers[0].terminate).toHaveBeenCalled();
  });

  it("starts the time limit of a run only when Python is loaded", () => {
    const { runner, workers, lines, status } = setup();
    runner.run("while True: pass", "");
    vi.advanceTimersByTime(RUN_TIMEOUT_MS * 2);
    expect(status()).toBe("loading");
    workers[0].say({ type: "ready" });
    vi.advanceTimersByTime(RUN_TIMEOUT_MS - 1);
    expect(status()).toBe("running");
    vi.advanceTimersByTime(1);
    expect(status()).toBe("off");
    expect(lines).toEqual(["timeout 10"]);
  });
});
