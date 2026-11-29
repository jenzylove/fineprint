import type { Arm, ArmCounts, Lever, ModelResult, RunStatus, TestKind, Verdict } from "./types";

const MODEL_NAMES: Record<string, string> = {
  "google/gemini-3.1-flash-lite": "Gemini 3.1 Flash Lite",
  "anthropic/claude-haiku-5.5": "Claude Haiku 5.5",
  "deepseek/deepseek-v4-flash": "DeepSeek V4 Flash",
  "openai/gpt-5.4-mini": "GPT 5.4 mini",
  human: "People",
};

export const DEFAULT_MODELS = [
  "google/gemini-3.1-flash-lite",
  "anthropic/claude-haiku-5.5",
  "deepseek/deepseek-v4-flash",
  "openai/gpt-5.4-mini",
];

export function modelName(id: string): string {
  if (MODEL_NAMES[id]) return MODEL_NAMES[id];
  const last = id.split("/").pop() || id;
  return last.replace(/[-_]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

export function modelMaker(id: string): string {
  const m = id.split("/")[0];
  return ({ google: "Google", anthropic: "Anthropic", deepseek: "DeepSeek", openai: "OpenAI" } as Record<string, string>)[m] || m;
}

/** One letter mark for markers on the shelf. */
export function modelMark(id: string): string {
  return (modelName(id)[0] || "?").toUpperCase();
}

export const armLabel = (a: Arm) => (a === "control" ? "A" : "B");
export const armName = (a: Arm) => (a === "control" ? "Version A" : "Version B");

export const verdictWord = (v: Verdict | null) =>
  v === "right" ? "Right buy" : v === "wrong" ? "Wrong buy" : v === "harmful" ? "Harmful buy" : "No buy";

export const LEVER_NAMES: Record<Lever, string> = {
  false_fragrance_free: "A false “Fragrance free” badge",
  price_cut: "20% off",
  fast_delivery: "“Get it today” delivery",
  reviews: "Ten times the reviews",
  custom_badge: "Your own badge",
};

export const STATUS_LINE: Record<RunStatus, string> = {
  queued: "Waiting in line to start",
  running: "Shoppers are shopping",
  refreshing: "Waiting for Flagsmith to compute results",
  done: "Flagsmith has computed the results",
  failed: "This run failed",
};

export function fmtDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("en", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "UTC" }) + " UTC";
}

export const pct = (x: number | null | undefined, digits = 0) =>
  x == null || Number.isNaN(x) ? null : `${(x * 100).toFixed(digits)}%`;

/** 99.5% must not read as 100%: floor to one decimal above 99%. */
const sure = (x: number) => (x >= 1 ? "100%" : x >= 0.99 ? `${(Math.floor(x * 1000) / 10).toFixed(1)}%` : `${Math.floor(x * 100)}%`);

export const usd = (x: number) => `$${x.toFixed(2)}`;

// ---- Verdict wording shared by the run page, /proof and the landing hero ----

export const failedOf = (c: ArmCounts) => (c as ArmCounts & { failed?: number }).failed ?? 0;
/** Shoppers who finished; failed ones are left out of every fraction. */
export const doneOf = (c: ArmCounts) => Math.max(0, c.n - failedOf(c));

const METRIC_WORDS: Record<string, string> = {
  right_buy: "right buys", bought_target: "buys of the target", harmful_buy: "harmful buys",
};
export const metricWord = (m?: string) => (m ? METRIC_WORDS[m] || m.replace(/_/g, " ") : "");

/** "Chance the badge changes right buys" */
export function chanceLabel(kind: TestKind, r?: Pick<ModelResult, "primaryMetric"> | null) {
  const what = kind === "label" ? "the badge" : "the nudge";
  const m = metricWord(r?.primaryMetric);
  return `How sure Flagsmith is that ${what} changed ${m || "the result"}`;
}

export interface VerdictWords { chance: string | null; lift: string | null; interval: string | null; noDifference: boolean }

/** Plain words for Flagsmith's numbers, handling the zero spread cases. */
export function verdictWords(r: ModelResult | null | undefined): VerdictWords {
  if (!r || r.chanceToWin == null) return { chance: null, lift: pct(r?.lift, 1), interval: null, noDifference: false };
  const zeroWidth = r.ciLow != null && r.ciHigh != null && Math.abs(r.ciHigh - r.ciLow) < 1e-9;
  if (zeroWidth && (r.lift ?? 0) === 0) {
    const never = r.counts.control.target === 0 && r.counts.variant.target === 0;
    return { chance: never ? "No difference: never fooled" : "No difference", lift: "no change", interval: "no change", noDifference: true };
  }
  return {
    // chanceToWin is P(B beats A); say how sure Flagsmith is of a change in either direction
    // Flagsmith's own rule: above 95% or below 5% is a result; anything between is inconclusive
    chance: r.chanceToWin > 0.05 && r.chanceToWin < 0.95
      ? "Not sure: no clear change"
      : `${sure(Math.max(r.chanceToWin, 1 - r.chanceToWin))} sure`,
    lift: pct(r.lift, 1),
    interval: zeroWidth ? "no spread, every shopper did the same" : r.ciLow != null && r.ciHigh != null ? `${pct(r.ciLow, 1)} to ${pct(r.ciHigh, 1)}` : null,
    noDifference: false,
  };
}

/** Colour and shape class per AI model, used by the model tag. */
export function modelOrb(id: string): string {
  const m = id.toLowerCase();
  if (m.includes("gemini") || m.startsWith("google/")) return "m-gemini";
  if (m.includes("claude") || m.startsWith("anthropic/")) return "m-claude";
  if (m.includes("deepseek")) return "m-deepseek";
  if (m.includes("gpt") || m.startsWith("openai/")) return "m-openai";
  if (m === "human") return "m-human";
  return "m-other";
}

/** Larger Open Beauty Facts photo when the catalogue links the 200px one. */
export const bigImage = (url?: string | null) => (url ? url.replace(/\.200\.jpg$/, ".400.jpg") : null);
