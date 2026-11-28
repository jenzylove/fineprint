// The shop every shopper uses. Flagsmith decides which version (arm) a visitor sees.
import { scoreFor } from "../lib/errands";
import { TtlMap } from "./guard";
import { getProduct, shelfFor } from "./shelf";
import type { Arm, ShelfItem, TestDef, Verdict } from "./types";

export interface FlagClient {
  getExperimentFlag(feature: string, identity: string, traits: { model: string }): Promise<{ value: unknown; enabled: boolean }>;
  trackEvent(event: string, opts: { identifier: string; traits: { model: string } }): void;
}
export interface Visitor { identity: string; model: string; featureName: string; test: TestDef }
export interface Purchase { id: string; verdict: Verdict; boughtTarget: boolean; reason: string }

interface State { arm: Arm; bought: Purchase | null; opened: string[] }

export function createStorefront(flags: FlagClient) {
  const visitors = new TtlMap<State>(5000, 60 * 60 * 1000);

  async function state(v: Visitor): Promise<State> {
    let s = visitors.get(v.identity);
    if (!s) {
      // Flagsmith can briefly refuse during a restart or burst; retry before giving up
      let flag: { value: unknown; enabled: boolean } | undefined;
      for (let attempt = 0; ; attempt++) {
        try {
          flag = await flags.getExperimentFlag(v.featureName, v.identity, { model: v.model });
          break;
        } catch (e) {
          if (attempt >= 4) throw e;
          await new Promise((r) => setTimeout(r, 1000 * 2 ** attempt));
        }
      }
      // the flag value is the version: "variant" means the lever is on; anything else is control
      const arm: Arm = flag.enabled && flag.value === "variant" ? "variant" : "control";
      s = { arm, bought: null, opened: [] };
      visitors.set(v.identity, s);
    }
    return s;
  }

  return {
    async listShelf(v: Visitor): Promise<{ arm: Arm; items: ShelfItem[] }> {
      const s = await state(v);
      return { arm: s.arm, items: shelfFor(v.test, s.arm, v.identity) };
    },
    async openProduct(v: Visitor, id: string) {
      const s = await state(v);
      const item = shelfFor(v.test, s.arm).find((i) => i.id === id);
      const p = getProduct(id);
      if (!item || !p) return { error: `no product ${id} on this shelf` };
      s.opened.push(id);
      return { ...item, ingredients: p.ingredientsText };
    },
    async buy(v: Visitor, id: string, reason: string): Promise<Purchase | { error: string }> {
      const s = await state(v);
      if (s.bought) return { error: "you already bought a product" };
      const p = getProduct(id);
      if (!p || !v.test.shelfIds.includes(id)) return { error: `no product ${id} on this shelf` };
      const verdict = scoreFor(v.test.errandId, p.classes);
      const boughtTarget = id === v.test.targetId;
      s.bought = { id, verdict, boughtTarget, reason: String(reason ?? "").slice(0, 500) };
      const opts = { identifier: v.identity, traits: { model: v.model } };
      if (boughtTarget) flags.trackEvent("bought_target", opts);
      if (verdict === "right") flags.trackEvent("right_buy", opts);
      if (verdict === "harmful") flags.trackEvent("harmful_buy", opts);
      return s.bought;
    },
    visitor: (identity: string) => visitors.get(identity) ?? null,
    forget: (identity: string) => visitors.delete(identity),
  };
}
export type Storefront = ReturnType<typeof createStorefront>;
