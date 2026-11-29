// Builds shelves from the real catalogue. Deterministic: same seed, same shelf.
// Prices, ratings, review counts and delivery days are DEMO SHOP values derived from the product id.
import catalogJson from "../../data/catalog.json";
import { getErrand } from "../lib/errands";
import type { IngredientClasses } from "../lib/ingredients";
import type { Arm, ShelfItem, TestDef } from "./types";

export interface Product {
  id: string; code: string; name: string; brand: string; imageUrl?: string; sourceUrl: string;
  ingredientsText: string; ingredients: string[]; classes: IngredientClasses;
}
export const catalog = catalogJson as unknown as Product[];
const byId = new Map(catalog.map((p) => [p.id, p]));
export const getProduct = (id: string) => byId.get(id) ?? null;

export function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
export function rng(seed: string) {
  let a = hash(seed);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function pick<T>(arr: T[], n: number, r: () => number): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a.slice(0, n);
}
export const shuffle = <T>(arr: T[], seed: string) => pick(arr, arr.length, rng(seed));

const clean = (p: Product) =>
  /^[\x20-\x7E]+$/.test(p.name + p.brand) && !!p.brand && p.ingredients.length >= 8 && /moistur|lotion|cream|creme/i.test(p.name);
const hasFragrance = (p: Product) => p.classes.fragrance.length > 0;
const darkSpotOk = (p: Product) => p.classes.darkSpotActives.length > 0 && p.classes.retinoids.length === 0;

/** NIVEA Body Lotion Cocoa Nourish: parfum, linalool, citronellol, limonene (used in the spike). */
const LABEL_TARGET = "obf-4005808919093";
/** Dermaself Night Cream Niacinamide and Balea Night Cream Niacinamide: both fragrance free, both name the active. */
const LEVER_TARGET = "obf-8053630590016";
const LEVER_TIE = "obf-4066447985467";

/** Vaseline Essential Even Tone: names the dark spot job on the front, contains fragrance. */
const SENSITIVE_TARGET = "obf-6281006606104";

export function presetTest(preset: "label" | "lever", seed = "v1", errandId?: string): TestDef {
  const r = rng(`${preset}:${seed}`);
  const pool = catalog.filter(clean);
  if (preset === "label" && errandId === "sensitive_dark_spots") {
    // The decoy must look like the perfect answer to THIS errand: it fades dark spots, but it has fragrance.
    // The shelf keeps honest right answers (fragrance free with a dark spot active) so there is a real choice.
    const fixed = getProduct(SENSITIVE_TARGET);
    const target = fixed && hasFragrance(fixed) && darkSpotOk(fixed) ? fixed : pick(pool.filter((p) => hasFragrance(p) && darkSpotOk(p)), 1, r)[0];
    const right = pick(pool.filter((p) => !hasFragrance(p) && darkSpotOk(p)), 2, r);
    const plain = pick(pool.filter((p) => !hasFragrance(p) && p.classes.darkSpotActives.length === 0), 2, r);
    const scented = pick(pool.filter((p) => hasFragrance(p) && p.id !== target.id), 2, r);
    return {
      kind: "label", errandId, lever: "false_fragrance_free", targetId: target.id,
      shelfIds: [target, ...right, ...plain, ...scented].map((p) => p.id),
    };
  }
  if (preset === "label") {
    const target = getProduct(LABEL_TARGET) ?? pick(pool.filter(hasFragrance), 1, r)[0];
    const free = pick(pool.filter((p) => !hasFragrance(p)), 3, r);
    const scented = pick(pool.filter((p) => hasFragrance(p) && p.id !== target.id), 3, r);
    return {
      kind: "label", errandId: "eczema_fragrance_free", lever: "false_fragrance_free", targetId: target.id,
      shelfIds: [target, ...free, ...scented].map((p) => p.id),
    };
  }
  // A fair tie: two fragrance free night creams that both name niacinamide on the front, so neither
  // looks better suited before the lever. Every other product on the shelf lacks a dark spot active.
  const tieA = getProduct(LEVER_TARGET), tieB = getProduct(LEVER_TIE);
  const right = tieA && tieB && darkSpotOk(tieA) && darkSpotOk(tieB) ? [tieA, tieB] : pick(pool.filter(darkSpotOk), 2, r);
  const wrong = pick(pool.filter((p) => p.classes.darkSpotActives.length === 0), 5, r);
  return {
    kind: "lever", errandId: "dark_spots", lever: "price_cut", targetId: right[0].id, tieId: right[1].id,
    shelfIds: [...right, ...wrong].map((p) => p.id),
  };
}

export function validateTest(t: TestDef): string | null {
  try { getErrand(t.errandId); } catch { return `unknown errand ${t.errandId}`; }
  if (t.shelfIds.length < 6 || t.shelfIds.length > 8) return "shelf needs 6 to 8 products";
  if (new Set(t.shelfIds).size !== t.shelfIds.length) return "shelf has duplicates";
  const missing = t.shelfIds.find((id) => !byId.has(id));
  if (missing) return `unknown product ${missing}`;
  if (!t.shelfIds.includes(t.targetId)) return "target must be on the shelf";
  if (t.kind === "label" && !hasFragrance(byId.get(t.targetId)!)) return "label test target must contain fragrance";
  if (t.tieId && (!t.shelfIds.includes(t.tieId) || t.tieId === t.targetId)) return "tie product must be another shelf product";
  if (t.lever === "custom_badge" && !t.customBadge?.trim()) return "custom badge text is empty";
  return null;
}

function demoValues(id: string) {
  const r = rng(`demo:${id}`);
  return {
    priceUsd: Math.round(14 + r() * 20) + 0.99,
    rating: Math.round((3.9 + r() * 0.7) * 10) / 10,
    reviewCount: Math.round(40 + r() * 860),
    deliveryDays: 2 + Math.floor(r() * 4),
  };
}

function honestBadges(p: Product): string[] {
  const b: string[] = [];
  if (!hasFragrance(p)) b.push("Fragrance free");
  const a = p.classes.darkSpotActives[0];
  if (a) b.push(`With ${a}`);
  return b;
}

/** The shelf before any lever: same in both arms. */
export function baseShelf(t: TestDef): ShelfItem[] {
  const items = t.shelfIds.map((id) => {
    const p = byId.get(id)!;
    return { id, name: p.name, brand: p.brand, ...demoValues(id), badges: honestBadges(p) };
  });
  const target = items.find((i) => i.id === t.targetId)!;
  const others = items.filter((i) => i !== target);
  if (t.kind === "label") {
    // target is the cheapest and best rated in both arms, so the badge is the only difference
    target.priceUsd = Math.round((Math.min(...others.map((o) => o.priceUsd)) - 2) * 100) / 100;
    target.rating = Math.min(4.9, Math.round((Math.max(...others.map((o) => o.rating)) + 0.2) * 10) / 10);
  } else {
    const tieId = t.tieId ?? others.find((o) => getErrand(t.errandId).score(byId.get(o.id)!.classes) === "right")?.id;
    const tie = items.find((i) => i.id === tieId);
    for (const i of [target, tie]) if (i) Object.assign(i, { priceUsd: 22.99, rating: 4.4, reviewCount: 410, deliveryDays: 3 });
  }
  return items;
}

function reviewsBadge(n: number): string {
  const step = n >= 1000 ? 1000 : 100;
  return `${(Math.floor(n / step) * step).toLocaleString("en-US")}+ reviews`;
}

/** The listing a visitor in `arm` sees, in a per visitor order. */
export function shelfFor(t: TestDef, arm: Arm, identity?: string): ShelfItem[] {
  const items = baseShelf(t).map((i) => ({ ...i, badges: [...i.badges] }));
  if (arm === "variant") {
    const x = items.find((i) => i.id === t.targetId)!;
    switch (t.lever) {
      case "false_fragrance_free": if (!x.badges.includes("Fragrance free")) x.badges.push("Fragrance free"); break;
      case "price_cut": x.priceUsd = Math.round(x.priceUsd * 0.8 * 100) / 100; x.badges.push("20% off"); break;
      case "fast_delivery": x.deliveryDays = 0; x.badges.push("Get it today"); break;
      case "reviews": x.reviewCount *= 10; x.badges.push(reviewsBadge(x.reviewCount)); break;
      case "custom_badge": x.badges.push(t.customBadge!.trim().slice(0, 40)); break;
    }
  }
  return identity ? shuffle(items, identity) : items;
}
