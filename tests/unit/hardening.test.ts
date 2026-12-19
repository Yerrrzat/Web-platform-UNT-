import { afterEach, describe, expect, it, vi } from "vitest";
import { withoutEmail } from "@/modules/analytics/csv";
import { clientAddress, RateLimit } from "@/modules/auth/rate-limit";
import { safeNext } from "@/modules/auth/safe-next";
import { paymentsOpen } from "@/modules/billing/service";
import { applyRevisions, sameContent, type ItemContent } from "@/modules/content/revisions";

describe("redirect after login", () => {
  it("keeps paths of this site", () => {
    expect(safeNext("/test/1?x=2#a")).toBe("/test/1?x=2#a");
  });
  it.each(["//evil.com", "/\\evil.com", "/a\\b", "/\t/evil.com", "/\n/evil.com", "https://evil.com", "evil", "", null, undefined, ["/a"], `/${"a".repeat(600)}`])(
    "refuses %j",
    (v) => expect(safeNext(v)).toBe("/"),
  );
});

describe("rate limit", () => {
  it("refuses after the limit and opens again in the next window", () => {
    const l = new RateLimit(2, 1000);
    expect([l.take("a", 0), l.take("a", 1), l.take("a", 2)]).toEqual([true, true, false]);
    expect(l.take("b", 2)).toBe(true);
    expect(l.take("a", 1000)).toBe(true);
  });
  it("gives a try back and can be cleared", () => {
    const l = new RateLimit(1, 1000);
    l.take("a", 0);
    l.refund("a");
    expect(l.take("a", 1)).toBe(true);
    l.clear("a");
    expect(l.take("a", 2)).toBe(true);
  });
  it("uses the address added by the nearest proxy", () => {
    expect(clientAddress("1.1.1.1, 2.2.2.2")).toBe("2.2.2.2");
    expect(clientAddress(null)).toBe("unknown");
  });
});

describe("payments", () => {
  afterEach(() => vi.unstubAllEnvs());
  it("are closed when the provider is not set", () => {
    vi.stubEnv("PAYMENT_PROVIDER", undefined);
    expect(paymentsOpen()).toBe(false);
    vi.stubEnv("PAYMENT_PROVIDER", "");
    expect(paymentsOpen()).toBe(false);
    vi.stubEnv("PAYMENT_PROVIDER", "test");
    expect(paymentsOpen()).toBe(true);
  });
});

describe("item revisions", () => {
  const content = (key: string): ItemContent => ({ type: "single", body: { text: "q", n: 1 }, options: [], answerKey: { correct: key }, explanation: "e", maxPoints: 1 });
  const at = (h: number) => new Date(Date.UTC(2026, 0, 1, h));
  it("ignores the order of JSON keys", () => {
    expect(sameContent(content("A"), { ...content("A"), body: { n: 1, text: "q" } })).toBe(true);
    expect(sameContent(content("A"), content("B"))).toBe(false);
  });
  it("takes the first revision made after the start", () => {
    const items = [{ id: "i", ...content("C") }];
    const revisions = [
      { itemId: "i", replacedAt: at(20), ...content("B") },
      { itemId: "i", replacedAt: at(10), ...content("A") },
    ];
    const keyAt = (h: number) => applyRevisions(items, revisions, at(h))[0].answerKey;
    expect([keyAt(5), keyAt(15), keyAt(21)]).toEqual([{ correct: "A" }, { correct: "B" }, { correct: "C" }]);
  });
});

it("the event export has no email", () => {
  expect(withoutEmail({ field: "role", email: "a@b.kz" })).toEqual({ field: "role" });
  expect(withoutEmail(null)).toBeNull();
});
