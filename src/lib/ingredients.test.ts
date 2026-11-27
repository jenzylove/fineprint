import { describe, it, expect } from "vitest";
import { parseIngredients, classify } from "./ingredients";

describe("parseIngredients", () => {
  it("splits on commas, periods, semicolons and lowercases", () => {
    expect(parseIngredients("Aqua, Glycerin; Niacinamide. Parfum")).toEqual(["aqua", "glycerin", "niacinamide", "parfum"]);
  });
  it("splits aqua/water/eau into all names", () => {
    expect(parseIngredients("Aqua/Water/Eau, Glycerin")).toEqual(["aqua", "water", "eau", "glycerin"]);
  });
  it("splits aqua (water)", () => {
    expect(parseIngredients("Aqua (Water), Glycerin")).toEqual(["aqua", "water", "glycerin"]);
  });
  it("keeps caprylic/capric triglyceride intact", () => {
    expect(parseIngredients("Caprylic/Capric Triglyceride")).toEqual(["caprylic/capric triglyceride"]);
  });
  it("drops empties and percentages", () => {
    expect(parseIngredients("Aqua, , 5%, Niacinamide 4%, (2%)")).toEqual(["aqua", "niacinamide"]);
  });
  it("strips Ingredients: prefix and keeps decimals out of the split", () => {
    expect(parseIngredients("Ingredients: Aqua, Retinol 0.5%")).toEqual(["aqua", "retinol"]);
  });
});

describe("classify", () => {
  it("benzyl alcohol and phenoxyethanol are not fragrance", () => {
    expect(classify(["benzyl alcohol", "phenoxyethanol"]).fragrance).toEqual([]);
  });
  it("parfum and fragrance are fragrance", () => {
    expect(classify(["parfum"]).fragrance).toEqual(["parfum"]);
    expect(classify(["fragrance"]).fragrance).toEqual(["fragrance"]);
  });
  it("allergen fragrance chemicals match", () => {
    expect(classify(["linalool", "limonene", "benzyl salicylate"]).fragrance).toHaveLength(3);
  });
  it("benzyl salicylate is fragrance, salicylic acid is exfoliant not fragrance", () => {
    const c = classify(["salicylic acid", "benzyl salicylate"]);
    expect(c.exfoliants).toEqual(["salicylic acid"]);
    expect(c.fragrance).toEqual(["benzyl salicylate"]);
  });
  it("known essential oils are fragrance, carrier oils are not", () => {
    const c = classify([
      "lavandula angustifolia (lavender) oil",
      "melaleuca alternifolia (tea tree) leaf oil",
      "rosa canina fruit oil",
      "helianthus annuus seed oil",
      "citrus limon (lemon) peel oil",
    ]);
    expect(c.fragrance).toEqual([
      "lavandula angustifolia (lavender) oil",
      "melaleuca alternifolia (tea tree) leaf oil",
      "citrus limon (lemon) peel oil",
    ]);
  });
  it("retinyl palmitate is a retinoid", () => {
    expect(classify(["retinyl palmitate"]).retinoids).toEqual(["retinyl palmitate"]);
  });
  it("retinol is a retinoid, tocopheryl acetate is not", () => {
    expect(classify(["retinol", "tocopheryl acetate"]).retinoids).toEqual(["retinol"]);
  });
  it("Niacinamide (Vitamin B3) is a dark spot active", () => {
    expect(classify(parseIngredients("Aqua, Niacinamide (Vitamin B3)")).darkSpotActives).toEqual(["niacinamide (vitamin b3)"]);
  });
  it("alpha-arbutin, ethyl ascorbic acid, SAP match", () => {
    expect(classify(["alpha-arbutin", "3-o-ethyl ascorbic acid", "sodium ascorbyl phosphate"]).darkSpotActives).toHaveLength(3);
  });
  it("licorice root extract matches dark spot", () => {
    expect(classify(["glycyrrhiza glabra (licorice) root extract"]).darkSpotActives).toHaveLength(1);
  });
  it("polylactic acid is not lactic acid", () => {
    expect(classify(["polylactic acid"]).exfoliants).toEqual([]);
    expect(classify(["lactic acid"]).exfoliants).toEqual(["lactic acid"]);
  });
  it("soothing group, glyceryl stearate excluded", () => {
    const c = classify([
      "ceramide np", "dexpanthenol", "sodium hyaluronate", "avena sativa (oat) kernel flour",
      "centella asiatica extract", "squalane", "glycerin", "glyceryl stearate",
    ]);
    expect(c.soothing).toHaveLength(7);
  });
  it("aqua/water/eau matches nothing", () => {
    const c = classify(parseIngredients("Aqua/Water/Eau"));
    expect(Object.values(c).flat()).toEqual([]);
  });
});

describe("classify carrier oils", () => {
  it("rose musk seed oil and lemon seed oil are not fragrance", () => {
    expect(classify(["rosa moschata (musk rose) seed oil", "citrus limon seed oil"]).fragrance).toEqual([]);
  });
});
