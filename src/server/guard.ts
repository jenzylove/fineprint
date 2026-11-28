// Abuse guards: model allowlist, client IP, rate limits, bounded maps, signed visitor cookie, plain errors.
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

/** The only models a lab run may use (same list as the UI's DEFAULT_MODELS). */
export const ALLOWED_MODELS = [
  "google/gemini-3.1-flash-lite",
  "anthropic/claude-haiku-5.5",
  "deepseek/deepseek-v4-flash",
  "openai/gpt-5.4-mini",
];

/** Railway appends the real client IP last, so the right most x-forwarded-for entry is the trusted one. */
export function clientIp(req: Request): string {
  const xff = req.headers.get("x-forwarded-for");
  const last = xff?.split(",").map((s) => s.trim()).filter(Boolean).at(-1);
  return last || req.headers.get("x-real-ip") || "local";
}

/** Map with a size cap and a time to live per entry (oldest entries go first). */
export class TtlMap<V> {
  private m = new Map<string, { v: V; at: number }>();
  constructor(private max = 5000, private ttlMs = 60 * 60 * 1000) {}
  get(k: string): V | undefined {
    const e = this.m.get(k);
    if (!e) return undefined;
    if (Date.now() - e.at > this.ttlMs) { this.m.delete(k); return undefined; }
    this.m.delete(k); this.m.set(k, { v: e.v, at: Date.now() }); // refresh recency and ttl
    return e.v;
  }
  has(k: string) { return this.get(k) !== undefined; }
  set(k: string, v: V) {
    this.m.delete(k);
    this.m.set(k, { v, at: Date.now() });
    while (this.m.size > this.max) this.m.delete(this.m.keys().next().value!);
  }
  delete(k: string) { return this.m.delete(k); }
  get size() { return this.m.size; }
}

const g = globalThis as unknown as { __fpHits?: TtlMap<number[]> };
const hits = (g.__fpHits ??= new TtlMap<number[]>(20000, 60 * 60 * 1000));
/** Sliding window limit. Returns true when the call is allowed. */
export function allow(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const list = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (list.length >= limit) { hits.set(key, list); return false; }
  list.push(now);
  hits.set(key, list);
  return true;
}

function secret(): string {
  const s = process.env.COOKIE_SECRET;
  if (!s && process.env.NODE_ENV === "production") throw new Error("COOKIE_SECRET is not set");
  return s || "dev-only-cookie-secret";
}
const sign = (id: string) => createHmac("sha256", secret()).update(id).digest("base64url").slice(0, 32);
/** A new server issued visitor cookie value: "<id>.<hmac>". */
export function newVisitorCookie(): string {
  const id = `human-${randomBytes(12).toString("hex")}`;
  return `${id}.${sign(id)}`;
}
/** The identity inside a cookie value, or null if it was not issued by this server. */
export function visitorFromCookie(v: string | undefined): string | null {
  if (!v) return null;
  const i = v.lastIndexOf(".");
  if (i < 1) return null;
  const id = v.slice(0, i), mac = Buffer.from(v.slice(i + 1)), want = Buffer.from(sign(id));
  return mac.length === want.length && timingSafeEqual(mac, want) ? id : null;
}

export const newOwnerToken = () => randomBytes(24).toString("base64url");
export const hashToken = (t: string) => createHash("sha256").update(t).digest("hex");
export function tokenMatches(token: string | null, hash: string | null): boolean {
  if (!token) return false;
  const admin = process.env.ADMIN_SHIP_TOKEN;
  if (admin && token.length === admin.length && timingSafeEqual(Buffer.from(token), Buffer.from(admin))) return true;
  if (!hash) return false;
  return timingSafeEqual(Buffer.from(hashToken(token)), Buffer.from(hash));
}

/** Plain words for a raw error; the raw text is kept separately for the proof page. */
export function plainError(raw: string): string {
  const r = raw.toLowerCase();
  if (r.includes("openrouter 429") || (r.includes("openrouter") && r.includes("rate"))) return "OpenRouter rate limit";
  if (r.includes("openrouter 402") || r.includes("credit")) return "OpenRouter credit ran out";
  if (r.includes("openrouter")) return "OpenRouter had a problem answering";
  if (r.includes("not available on openrouter")) return "this model is not available right now";
  if (r.includes("does not support tool")) return "this model cannot use shop tools";
  if (r.includes("cooldown")) return "Flagsmith asks us to wait a few minutes before recomputing";
  if (r.includes("results did not arrive") || r.includes("failed to compute")) return "Flagsmith did not finish computing the results";
  if (r.includes("restarted")) return "the server restarted while shoppers were running";
  if (r.includes("flagsmith") || r.includes("fetch failed") || r.includes("econnrefused") || r.includes("timeout") || r.includes("aborted"))
    return "Flagsmith was briefly unreachable";
  return "something went wrong";
}
