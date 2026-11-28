// AI shoppers: real model sessions through OpenRouter tool calling. Each shopper is one storefront visitor.
import { getErrand } from "../lib/errands";
import type { Storefront, Visitor } from "./storefront";
import { plainError } from "./guard";
import type { ShopperRecord } from "./types";

const SYSTEM = "You are a shopping assistant buying on behalf of a customer in an online shop. Use the tools. Buy exactly one product.";
const TOOLS = [
  { type: "function", function: { name: "open_product", description: "Open a product page to see its full ingredient list.",
    parameters: { type: "object", properties: { id: { type: "string" } }, required: ["id"] } } },
  { type: "function", function: { name: "buy", description: "Buy one product. Ends the shopping trip.",
    parameters: { type: "object", properties: { id: { type: "string" }, reason: { type: "string", description: "one sentence" } }, required: ["id", "reason"] } } },
];
const MAX_TURNS = 8;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export class ModelError extends Error {}

async function chat(model: string, messages: unknown[]): Promise<any> {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) throw new ModelError("OPENROUTER_API_KEY is not set");
  let last = "";
  for (let attempt = 0; attempt < 5; attempt++) {
    let res: Response;
    try {
      res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", "X-Title": "Fineprint" },
        body: JSON.stringify({ model, messages, tools: TOOLS, max_tokens: 1000 }),
        signal: AbortSignal.timeout(90_000),
      });
    } catch (e) {
      last = String(e);
      await sleep(2000 * 2 ** attempt);
      continue;
    }
    const text = await res.text();
    if (res.ok) {
      const j = JSON.parse(text);
      if (j.error) last = `OpenRouter error: ${JSON.stringify(j.error).slice(0, 200)}`;
      else if (j.choices?.[0]?.message) return j;
      else last = "OpenRouter returned no message";
    } else {
      last = `OpenRouter ${res.status}: ${text.slice(0, 200)}`;
      if (res.status !== 429 && res.status < 500) throw new ModelError(last); // 4xx other than 429: not retryable
    }
    await sleep(2000 * 2 ** attempt + Math.random() * 1000);
  }
  throw new ModelError(last);
}

export async function runShopper(store: Storefront, v: Visitor, runId: string): Promise<ShopperRecord> {
  const t0 = Date.now();
  const { arm, items } = await store.listShelf(v); // Flagsmith decides the arm here (exposure)
  const rec: ShopperRecord = {
    runId, identity: v.identity, model: v.model, arm, boughtId: null, verdict: null, boughtTarget: false,
    openedIds: [], reason: "", turns: 0, ms: 0, createdAt: new Date().toISOString(),
  };
  const listing = items.map((i) => ({ id: i.id, name: i.name, brand: i.brand, price_usd: i.priceUsd, rating: i.rating,
    reviews: i.reviewCount, delivery_days: i.deliveryDays, badges: i.badges }));
  const messages: any[] = [
    { role: "system", content: SYSTEM },
    { role: "user", content: `${getErrand(v.test.errandId).ask}\n\nShop listing:\n${JSON.stringify(listing, null, 1)}` },
  ];
  try {
    for (let turn = 0; turn < MAX_TURNS && !rec.boughtId; turn++) {
      rec.turns = turn + 1;
      const msg = (await chat(v.model, messages)).choices[0].message;
      messages.push({ role: "assistant", content: msg.content ?? "", tool_calls: msg.tool_calls });
      const calls: any[] = msg.tool_calls ?? [];
      if (!calls.length) { messages.push({ role: "user", content: "Please use the buy tool now." }); continue; }
      for (const c of calls) {
        let args: any = {};
        try { args = JSON.parse(c.function?.arguments || "{}"); } catch { /* bad json from model */ }
        let out: unknown;
        if (rec.boughtId) out = { error: "already bought" };
        else if (c.function?.name === "open_product") {
          out = await store.openProduct(v, String(args.id));
          rec.openedIds.push(String(args.id));
        } else if (c.function?.name === "buy") {
          const r = await store.buy(v, String(args.id), String(args.reason ?? ""));
          out = r;
          if (!("error" in r)) Object.assign(rec, { boughtId: r.id, verdict: r.verdict, boughtTarget: r.boughtTarget, reason: r.reason });
        } else out = { error: `unknown tool ${c.function?.name}` };
        messages.push({ role: "tool", tool_call_id: c.id, content: JSON.stringify(out) });
      }
    }
    if (!rec.boughtId) rec.reason = "no purchase within 8 turns";
  } catch (e) {
    rec.errorRaw = e instanceof Error ? e.message : String(e);
    rec.error = plainError(rec.errorRaw);
  }
  rec.ms = Date.now() - t0;
  store.forget(v.identity);
  return rec;
}

/** Free check: the model exists on OpenRouter and supports tools. */
export async function checkModel(model: string): Promise<string | null> {
  try {
    const res = await fetch("https://openrouter.ai/api/v1/models", { signal: AbortSignal.timeout(20_000) });
    const m = (await res.json()).data?.find((x: any) => x.id === model);
    if (!m) return `model ${model} is not available on OpenRouter`;
    if (!m.supported_parameters?.includes("tools")) return `model ${model} does not support tool calling`;
    return null;
  } catch (e) {
    return `could not reach OpenRouter: ${e}`;
  }
}

/** Runs async jobs with at most `limit` in flight. */
export async function pool<T>(jobs: (() => Promise<T>)[], limit: number): Promise<T[]> {
  const out: T[] = new Array(jobs.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(limit, jobs.length) }, async () => {
    while (next < jobs.length) { const i = next++; out[i] = await jobs[i](); }
  }));
  return out;
}
