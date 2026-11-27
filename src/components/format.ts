import type { Arm, Lever, RunStatus, Verdict } from "./types";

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

export const usd = (x: number) => `$${x.toFixed(2)}`;
