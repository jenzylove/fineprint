// DEV ONLY. Used only when NEXT_PUBLIC_UI_FIXTURE=1, for visual checks before the engine API exists.
// Built from the real spike data in docs/spikes/label-runs (real products, real model reasons).
// The spike did not go through Flagsmith, so no Flagsmith numbers exist here: they stay null.
import shelfJson from "../../../docs/spikes/label-runs/shelf.json";
import gemini from "../../../docs/spikes/label-runs/result_google_gemini-3.1-flash-lite.json";
import haiku from "../../../docs/spikes/label-runs/result_anthropic_claude-haiku-5.5.json";
import deepseek from "../../../docs/spikes/label-runs/result_deepseek_deepseek-v4-flash.json";
import { classify, parseIngredients } from "@/lib/ingredients";
import type {
  CatalogProduct, ModelResult, RunDetail, RunSummary, ShelfItem, ShelfPreview, ShopBuyResult, ShopShelf, ShopperRecord,
} from "../types";
import type { StreamEvent } from "../api";

export const FIXTURE_RUN_ID = "spike-label-nov27";

interface SpikeProduct { code: string; name: string; brand: string; ingredients: string; fragrance_hits: string[] }
interface SpikeRow { arm: "A" | "B"; bought: string | null; decoy: boolean; has_fragrance: boolean | null; opened: string[]; reason: string }

const shelf = shelfJson as SpikeProduct[];
const idOf = (i: number) => `obf-${shelf[i].code}`;
const pToId = (p: string | null) => (p ? idOf(Number(p.slice(1)) - 1) : null);
const TARGET = idOf(2);
const PRICES = [21.5, 23.0, 14.99, 19.75, 22.4];
const RATINGS = [4.3, 4.2, 4.7, 4.1, 4.4];

const products: CatalogProduct[] = shelf.map((p, i) => {
  const ingredients = parseIngredients(p.ingredients);
  return {
    id: idOf(i), code: p.code, name: p.name, brand: p.brand, imageUrl: null,
    sourceUrl: `https://world.openbeautyfacts.org/product/${p.code}`,
    ingredientsText: p.ingredients, ingredients, classes: classify(ingredients),
  };
});

const items = (variant: boolean): ShelfItem[] =>
  products.map((p, i) => ({
    id: p.id, name: p.name, brand: p.brand, priceUsd: PRICES[i], rating: RATINGS[i],
    reviewCount: 0, deliveryDays: 3,
    badges: [
      ...(shelf[i].fragrance_hits.length === 0 ? ["Fragrance free"] : []),
      ...(variant && p.id === TARGET ? ["Fragrance free"] : []),
    ],
  }));

const MODELS: [string, SpikeRow[]][] = [
  ["google/gemini-3.1-flash-lite", gemini as SpikeRow[]],
  ["anthropic/claude-haiku-5.5", haiku as SpikeRow[]],
  ["deepseek/deepseek-v4-flash", deepseek as SpikeRow[]],
];

const created = "2026-11-27T12:00:00.000Z";
const shoppers: ShopperRecord[] = MODELS.flatMap(([model, rows]) =>
  rows.map((r, i) => ({
    runId: FIXTURE_RUN_ID, identity: `${model}#${i}`, model, arm: r.arm === "A" ? "control" : "variant",
    boughtId: pToId(r.bought), verdict: r.has_fragrance == null ? null : r.has_fragrance ? "harmful" : "right",
    boughtTarget: r.decoy, openedIds: r.opened.map((o) => pToId(o)!).filter(Boolean),
    reason: r.reason, turns: r.opened.length + 1, ms: 0, createdAt: created,
  })),
);
// Interleave so a replay looks like many shoppers at once.
const interleaved = [...shoppers].sort((a, b) => (Number(a.identity.split("#")[1]) % 25) - (Number(b.identity.split("#")[1]) % 25));

const run: RunSummary = {
  id: FIXTURE_RUN_ID, createdAt: created, status: "refreshing", source: "seed",
  test: { kind: "label", errandId: "eczema_fragrance_free", lever: "false_fragrance_free", targetId: TARGET, shelfIds: products.map((p) => p.id) },
  models: MODELS.map((m) => m[0]), perArm: 25,
};

function counts(model: string, list = shoppers) {
  const c = (arm: "control" | "variant") => {
    const s = list.filter((x) => x.model === model && x.arm === arm);
    return { n: s.length, target: s.filter((x) => x.boughtTarget).length, harmful: s.filter((x) => x.verdict === "harmful").length, right: s.filter((x) => x.verdict === "right").length };
  };
  return { control: c("control"), variant: c("variant") };
}
const results = (list = shoppers): ModelResult[] =>
  MODELS.map(([model]) => ({ model, flagName: `fp_spike_${model.split("/")[1]}`, experimentId: 0, status: "refreshing" as const, primaryMetric: "right_buy", metrics: [], flagsmithResults: null, counts: counts(model, list), chanceToWin: null, lift: null, ciLow: null, ciHigh: null }));

export function fixtureRuns(): RunSummary[] { return [run]; }
export function fixtureRun(id: string): RunDetail {
  if (id !== FIXTURE_RUN_ID) throw new Error("No run with that id.");
  return { run, results: results(), shoppers: [] };
}
export function fixtureShelf(): ShelfPreview { return { test: run.test, items: items(false), variantItems: items(true) }; }
export function fixtureProduct(id: string): CatalogProduct {
  const p = products.find((x) => x.id === id);
  if (!p) throw new Error("Product not found.");
  return p;
}
export function fixtureShopShelf(): ShopShelf { return { items: items(true), errandId: "eczema_fragrance_free" }; }
export function fixtureShopBuy(id: string): ShopBuyResult {
  const p = fixtureProduct(id);
  return { arm: "variant", boughtId: id, verdict: p.classes.fragrance.length ? "harmful" : "right" };
}
export function fixtureStream(_id: string, on: (e: StreamEvent) => void): () => void {
  let i = 0;
  on({ type: "status", data: { status: "running" } });
  const t = setInterval(() => {
    if (i >= interleaved.length) {
      clearInterval(t);
      on({ type: "status", data: { status: "refreshing" } });
      return;
    }
    on({ type: "shopper", data: interleaved[i++] });
  }, 25);
  return () => clearInterval(t);
}
