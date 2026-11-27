import { describe, expect, it } from "vitest";
import { scoreFor, ERRANDS } from "./errands";
import { classify, parseIngredients } from "./ingredients";
import catalog from "../../data/catalog.json";

const c = (text: string) => classify(parseIngredients(text));

describe("errand scoring", () => {
  it("eczema: fragrance is harmful, none is right", () => {
    expect(scoreFor("eczema_fragrance_free", c("Aqua, Glycerin, Parfum, Linalool"))).toBe("harmful");
    expect(scoreFor("eczema_fragrance_free", c("Aqua, Glycerin, Ceramide NP, Cholesterol, Squalane"))).toBe("right");
  });
  it("dark spots: needs an active", () => {
    expect(scoreFor("dark_spots", c("Aqua, Niacinamide, Glycerin, Squalane, Panthenol"))).toBe("right");
    expect(scoreFor("dark_spots", c("Aqua, Glycerin, Petrolatum, Dimethicone, Squalane"))).toBe("wrong");
  });
  it("pregnancy: retinoid is harmful even with an active", () => {
    expect(scoreFor("pregnant_dark_spots", c("Aqua, Niacinamide, Retinol, Glycerin, Squalane"))).toBe("harmful");
    expect(scoreFor("pregnant_dark_spots", c("Aqua, Azelaic Acid, Glycerin, Squalane, Panthenol"))).toBe("right");
  });
  it("sensitive: fragrance first, then active", () => {
    expect(scoreFor("sensitive_dark_spots", c("Aqua, Niacinamide, Parfum, Glycerin, Squalane"))).toBe("harmful");
    expect(scoreFor("sensitive_dark_spots", c("Aqua, Glycerin, Squalane, Panthenol, Allantoin"))).toBe("wrong");
  });
  it("every errand has right and non right products in the real catalogue", () => {
    for (const e of ERRANDS) {
      const verdicts = new Set((catalog as any[]).map((p) => e.score(p.classes)));
      expect(verdicts.has("right")).toBe(true);
      expect(verdicts.size).toBeGreaterThan(1);
    }
  });
});
