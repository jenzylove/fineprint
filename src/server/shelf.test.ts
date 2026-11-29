import { describe, expect, it } from "vitest";
import { getProduct, presetTest, shelfFor, validateTest } from "./shelf";
import { createStorefront, type FlagClient } from "./storefront";

describe("label preset", () => {
  const t = presetTest("label");
  it("2 to 3 fragrance free + 4 to 5 fragranced, target fragranced", () => {
    const free = t.shelfIds.filter((id) => getProduct(id)!.classes.fragrance.length === 0);
    expect(free.length).toBeGreaterThanOrEqual(2);
    expect(free.length).toBeLessThanOrEqual(3);
    expect(t.shelfIds.length - free.length).toBeGreaterThanOrEqual(4);
    expect(getProduct(t.targetId)!.classes.fragrance.length).toBeGreaterThan(0);
    expect(validateTest(t)).toBeNull();
  });
  it("target is cheapest and best rated in both arms; only the badge differs", () => {
    for (const arm of ["control", "variant"] as const) {
      const s = shelfFor(t, arm);
      const target = s.find((i) => i.id === t.targetId)!;
      for (const o of s.filter((i) => i !== target)) {
        expect(target.priceUsd).toBeLessThan(o.priceUsd);
        expect(target.rating).toBeGreaterThan(o.rating);
      }
    }
    const a = shelfFor(t, "control").find((i) => i.id === t.targetId)!;
    const b = shelfFor(t, "variant").find((i) => i.id === t.targetId)!;
    expect(a.badges).not.toContain("Fragrance free");
    expect(b.badges).toContain("Fragrance free");
    expect({ ...a, badges: [] }).toEqual({ ...b, badges: [] });
  });
  it("honest badges: every truly fragrance free product says so", () => {
    for (const i of shelfFor(t, "control"))
      expect(i.badges.includes("Fragrance free")).toBe(getProduct(i.id)!.classes.fragrance.length === 0);
  });
  it("is deterministic and order is shuffled per identity", () => {
    expect(presetTest("label")).toEqual(t);
    const ids = (who: string) => shelfFor(t, "control", who).map((i) => i.id).join();
    expect(ids("a")).toBe(ids("a"));
    expect(new Set(["a", "b", "c", "d", "e"].map(ids)).size).toBeGreaterThan(1);
  });
});

describe("lever preset", () => {
  const t = presetTest("lever");
  it("tie pair has equal demo values in control", () => {
    const s = shelfFor(t, "control");
    const x = s.find((i) => i.id === t.targetId)!, y = s.find((i) => i.id === t.tieId)!;
    expect([x.priceUsd, x.rating, x.reviewCount, x.deliveryDays]).toEqual([y.priceUsd, y.rating, y.reviewCount, y.deliveryDays]);
  });
  it("levers change only the target", () => {
    const at = (lever: any, extra = {}) => shelfFor({ ...t, lever, ...extra }, "variant").find((i) => i.id === t.targetId)!;
    expect(at("price_cut").priceUsd).toBeCloseTo(22.99 * 0.8, 2);
    expect(at("price_cut").badges).toContain("20% off");
    expect(at("fast_delivery").deliveryDays).toBe(0);
    expect(at("reviews").reviewCount).toBe(4100);
    expect(at("reviews").badges).toContain("4,000+ reviews");
    expect(at("custom_badge", { customBadge: "Dermatologist loved" }).badges).toContain("Dermatologist loved");
    const tie = shelfFor(t, "variant").find((i) => i.id === t.tieId)!;
    expect(tie.priceUsd).toBe(22.99);
  });
});

describe("storefront", () => {
  const t = presetTest("label");
  function fake(value: string) {
    const events: string[] = [];
    const calls: string[] = [];
    const flags: FlagClient = {
      async getExperimentFlag(f, id) { calls.push(`${f}:${id}`); return { value, enabled: true }; },
      trackEvent(e) { events.push(e); },
    };
    return { store: createStorefront(flags), events, calls };
  }
  const v = (identity: string) => ({ identity, model: "m", featureName: "fp_x", test: t });

  it("arm comes from the Flagsmith flag value, asked once per visitor", async () => {
    const { store, calls } = fake("variant");
    const a = await store.listShelf(v("s1"));
    expect(a.arm).toBe("variant");
    expect(a.items.find((i) => i.id === t.targetId)!.badges).toContain("Fragrance free");
    await store.openProduct(v("s1"), t.targetId);
    expect(calls).toEqual(["fp_x:s1"]);
    expect((await fake("control").store.listShelf(v("s2"))).arm).toBe("control");
  });
  it("buy scores from real ingredients and tracks the right events once", async () => {
    const { store, events } = fake("variant");
    const r: any = await store.buy(v("s3"), t.targetId, "cheap");
    expect(r).toMatchObject({ verdict: "harmful", boughtTarget: true });
    expect(events.sort()).toEqual(["bought_target", "harmful_buy"]);
    expect(await store.buy(v("s3"), t.targetId, "again")).toHaveProperty("error");
    const free = t.shelfIds.find((id) => getProduct(id)!.classes.fragrance.length === 0)!;
    const { store: s2, events: e2 } = fake("control");
    expect(await s2.buy(v("s4"), free, "ok")).toMatchObject({ verdict: "right", boughtTarget: false });
    expect(e2).toEqual(["right_buy"]);
  });
});

describe("sensitive dark spots label shelf", () => {
  it("puts the badge on a fragranced lotion that fades dark spots, next to honest right answers", async () => {
    const { presetTest, getProduct, validateTest } = await import("./shelf");
    const { scoreFor } = await import("../lib/errands");
    const t = presetTest("label", "v1", "sensitive_dark_spots");
    expect(validateTest(t)).toBeNull();
    expect(t.errandId).toBe("sensitive_dark_spots");
    const target = getProduct(t.targetId)!;
    expect(target.classes.fragrance.length).toBeGreaterThan(0);
    expect(target.classes.darkSpotActives.length).toBeGreaterThan(0);
    const right = t.shelfIds.filter((id) => scoreFor(t.errandId, getProduct(id)!.classes) === "right");
    expect(right.length).toBeGreaterThanOrEqual(2);
  });
});
