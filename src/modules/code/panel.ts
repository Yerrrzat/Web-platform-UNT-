/** Pure helpers of the Python panel: output lines, drafts, code taken from a question. */

export type Line = { kind: "in" | "out" | "err" | "info"; text: string };

/** Scrollback is bounded: a program that prints a lot must not freeze the page. */
export const MAX_LINES = 400;
export const MAX_LINE_CHARS = 4000;
/** A run that takes longer is stopped (an endless loop must not hang the tab). */
export const RUN_TIMEOUT_MS = 10_000;

export function appendLines(log: Line[], add: Line[]): Line[] {
  const clipped = add.map((l) => (l.text.length > MAX_LINE_CHARS ? { ...l, text: l.text.slice(0, MAX_LINE_CHARS) + "…" } : l));
  return [...log, ...clipped].slice(-MAX_LINES);
}

/** Batched output may hold several lines; empty trailing lines are dropped. */
export function splitOutput(kind: Line["kind"], text: string): Line[] {
  return text
    .replace(/\n$/, "")
    .split("\n")
    .map((t) => ({ kind, text: t }));
}

type Store = Pick<Storage, "getItem" | "setItem">;

/** Storage is passed as a getter: with blocked site data even reading window.localStorage throws. */
export function readDraft(store: () => Store, key: string): string | null {
  try {
    return store().getItem(`py:${key}`);
  } catch {
    return null;
  }
}

export function writeDraft(store: () => Store, key: string, code: string): boolean {
  try {
    store().setItem(`py:${key}`, code);
    return true;
  } catch {
    return false;
  }
}

type Block = { type?: string; code?: unknown };
type Body = {
  code?: unknown;
  blocks?: Block[];
  context?: { code?: unknown; blocks?: Block[] };
  left?: { code?: unknown }[];
};

const codesOf = (blocks?: Block[]) => (blocks ?? []).filter((b) => b?.type === "code" && typeof b.code === "string").map((b) => b.code as string);

/**
 * The Python code shown in a question (body, context, matching left column), joined,
 * so the student can run it in practice and review. Null if the question has no code text.
 */
export function questionCode(body: unknown): string | null {
  if (!body || typeof body !== "object") return null;
  const b = body as Body;
  const parts = [
    ...(typeof b.context?.code === "string" ? [b.context.code] : []),
    ...codesOf(b.context?.blocks),
    ...(typeof b.code === "string" ? [b.code] : []),
    ...codesOf(b.blocks),
    ...(b.left ?? []).filter((l) => typeof l?.code === "string").map((l) => l.code as string),
  ].filter((p) => p.trim());
  return parts.length ? parts.join("\n\n") : null;
}

export const STARTER = "# Мұнда өз идеяңызды тексеріңіз\nprint(2 + 2)\n";
