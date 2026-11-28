import { describe, expect, it } from "vitest";
import { allow, clientIp, hashToken, newVisitorCookie, plainError, tokenMatches, TtlMap, visitorFromCookie } from "./guard";
import { counts } from "./runs";
import type { ShopperRecord } from "./types";

describe("guards", () => {
  it("visitor cookie: only server signed values count", () => {
    const c = newVisitorCookie();
    expect(visitorFromCookie(c)).toMatch(/^human-[0-9a-f]{24}$/);
    expect(visitorFromCookie("human-attacker")).toBeNull();
    expect(visitorFromCookie(c.replace(/.$/, (x) => (x === "A" ? "B" : "A")))).toBeNull();
  });
  it("client IP is the right most forwarded entry", () => {
    expect(clientIp(new Request("http://x", { headers: { "x-forwarded-for": "1.1.1.1, 9.9.9.9" } }))).toBe("9.9.9.9");
  });
  it("TtlMap keeps at most max entries, oldest out first", () => {
    const m = new TtlMap<number>(2, 1000);
    m.set("a", 1); m.set("b", 2); m.set("c", 3);
    expect([m.has("a"), m.has("b"), m.has("c")]).toEqual([false, true, true]);
  });
  it("rate limit", () => {
    expect([1, 2, 3].map(() => allow("t:k", 2, 1000))).toEqual([true, true, false]);
  });
  it("owner token", () => {
    expect(tokenMatches("abc", hashToken("abc"))).toBe(true);
    expect(tokenMatches("abd", hashToken("abc"))).toBe(false);
    expect(tokenMatches(null, hashToken("abc"))).toBe(false);
  });
  it("plain errors", () => {
    expect(plainError("OpenRouter 429: rate limited")).toBe("OpenRouter rate limit");
    expect(plainError("Flagsmith GET x -> 502 bad gateway")).toBe("Flagsmith was briefly unreachable");
  });
  it("counts leave errored shoppers out of n and report them as failed", () => {
    const s = (arm: "control" | "variant", error?: string) => ({ arm, error, verdict: error ? null : "right", boughtTarget: false }) as ShopperRecord;
    const c = counts([s("control"), s("control", "boom"), s("variant")]);
    expect(c.control).toEqual({ n: 1, target: 0, harmful: 0, right: 1, failed: 1 });
    expect(c.variant.n).toBe(1);
  });
});
