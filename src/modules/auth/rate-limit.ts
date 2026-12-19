/**
 * Limits for login and registration, kept in the memory of the server process.
 * Enough for one server; with several, each one counts on its own.
 */

type Bucket = { used: number; resetAt: number };

export class RateLimit {
  private buckets = new Map<string, Bucket>();

  constructor(
    private max: number,
    private windowMs: number,
  ) {}

  /** Counts one try. Returns false when the limit of the current window is used up. */
  take(key: string, now = Date.now()): boolean {
    const bucket = this.buckets.get(key);
    if (bucket && bucket.resetAt > now) {
      if (bucket.used >= this.max) return false;
      bucket.used++;
      return true;
    }
    if (this.buckets.size >= 10_000) {
      for (const [k, b] of this.buckets) if (b.resetAt <= now) this.buckets.delete(k);
    }
    this.buckets.set(key, { used: 1, resetAt: now + this.windowMs });
    return true;
  }

  /** Gives back a try that turned out to be fine. */
  refund(key: string) {
    const bucket = this.buckets.get(key);
    if (bucket && bucket.used > 0) bucket.used--;
  }

  clear(key: string) {
    this.buckets.delete(key);
  }
}

const MINUTE = 60_000;

function createLimits() {
  return {
    /** wrong passwords for one account, whoever tries */
    account: new RateLimit(10, 15 * MINUTE),
    /** wrong passwords from one address; a whole school may share it */
    address: new RateLimit(200, 15 * MINUTE),
    registration: new RateLimit(200, 60 * MINUTE),
    reset: new RateLimit(60, 60 * MINUTE),
  };
}

const store = globalThis as unknown as { authLimits?: ReturnType<typeof createLimits> };

/** One set per process, even if Next.js bundles this module several times. */
export const authLimits = (store.authLimits ??= createLimits());

/** The address added by the nearest proxy (or by Next.js itself): the client cannot choose the last one. */
export function clientAddress(forwardedFor: string | null): string {
  return forwardedFor?.split(",").pop()?.trim() || "unknown";
}
