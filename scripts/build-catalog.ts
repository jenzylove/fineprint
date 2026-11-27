// Builds data/catalog.json from Open Beauty Facts (ODbL). Run: npx tsx scripts/build-catalog.ts
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { parseIngredients, classify } from "../src/lib/ingredients";

const TERMS = [
  "moisturizer", "moisturiser", "face cream", "night cream", "body lotion", "serum",
  "niacinamide", "vitamin c serum", "retinol cream", "eczema cream", "baby lotion", "sensitive skin cream",
];
const PAGES_PER_TERM = 3;
const UA = "Fineprint/0.1 (hackathon demo)";
const FIELDS = "code,product_name,product_name_en,brands,ingredients_text,ingredients_text_en,image_front_small_url,image_url,categories_tags,lang";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function fetchJson(url: string): Promise<any | null> {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(url, { headers: { "User-Agent": UA } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch (e) {
      console.error(`  fetch failed (${attempt + 1}/2): ${(e as Error).message}`);
      await sleep(3000);
    }
  }
  return null;
}

function latinRatio(s: string): number {
  const letters = s.match(/\p{L}/gu) ?? [];
  if (!letters.length) return 0;
  const latin = letters.filter((c) => /\p{Script=Latin}/u.test(c)).length;
  return latin / letters.length;
}

interface Item {
  id: string; code: string; name: string; brand: string;
  imageUrl: string | null; sourceUrl: string;
  ingredientsText: string; ingredients: string[];
  classes: ReturnType<typeof classify>;
}

async function main() {
  const byCode = new Map<string, Item>();
  const seenNames = new Set<string>();
  let fetchedAny = false, failures = 0, raw = 0;

  for (const term of TERMS) {
    for (let page = 1; page <= PAGES_PER_TERM; page++) {
      const url = `https://world.openbeautyfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(term)}&search_simple=1&json=1&page_size=100&page=${page}&fields=${FIELDS}`;
      const data = await fetchJson(url);
      await sleep(1200);
      if (!data) { failures++; break; }
      fetchedAny = true;
      const products: any[] = data.products ?? [];
      if (!products.length) break;
      let kept = 0;
      for (const p of products) {
        raw++;
        const code = String(p.code ?? "").trim();
        const name = String(p.product_name_en || p.product_name || "").trim();
        const text = String(p.ingredients_text_en || p.ingredients_text || "").trim();
        if (!code || byCode.has(code) || !name || !text) continue;
        if (latinRatio(name) < 0.9 || latinRatio(text) < 0.95) continue;
        const ingredients = parseIngredients(text);
        if (ingredients.length < 5 || ingredients.some((i) => i.length > 80)) continue; // malformed, unseparated text
        const brand = String(p.brands ?? "").split(",")[0].trim();
        const key = `${brand}|${name}`.toLowerCase();
        if (seenNames.has(key)) continue;
        seenNames.add(key);
        byCode.set(code, {
          id: `obf-${code}`, code, name, brand,
          imageUrl: p.image_front_small_url || p.image_url || null,
          sourceUrl: `https://world.openbeautyfacts.org/product/${code}`,
          ingredientsText: text, ingredients, classes: classify(ingredients),
        });
        kept++;
      }
      console.log(`${term} p${page}: ${products.length} fetched, ${kept} new kept, total ${byCode.size}`);
      if (products.length < 100) break;
    }
  }

  if (!fetchedAny) {
    console.error("Open Beauty Facts unreachable or rate limited; nothing written.");
    process.exit(1);
  }
  const items = [...byCode.values()];
  const out = resolve(dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "../data/catalog.json");
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, JSON.stringify(items, null, 2) + "\n");

  const has = (k: keyof Item["classes"]) => items.filter((i) => i.classes[k].length > 0).length;
  console.log(`\nraw ${raw}, failures ${failures}, wrote ${items.length} products to ${out}`);
  console.log(`fragrance ${has("fragrance")}, no fragrance ${items.length - has("fragrance")}`);
  console.log(`retinoids ${has("retinoids")}, darkSpot ${has("darkSpotActives")}, exfoliants ${has("exfoliants")}, soothing ${has("soothing")}`);
  console.log(`fragrance-free AND darkSpot: ${items.filter((i) => !i.classes.fragrance.length && i.classes.darkSpotActives.length).length}`);
}

main();
