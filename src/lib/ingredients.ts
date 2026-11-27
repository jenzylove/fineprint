// Pure INCI parsing and classification. No network.

export interface IngredientClasses {
  fragrance: string[];
  retinoids: string[];
  darkSpotActives: string[];
  exfoliants: string[];
  soothing: string[];
}

const SLASH_SPLIT = new Set(["aqua", "water", "eau", "parfum", "fragrance", "perfume", "aroma", "flavor", "flavour"]);

function splitSlashes(token: string): string[] {
  if (!token.includes("/")) return [token];
  const parts = token.split("/").map((p) => p.trim()).filter(Boolean);
  const base = (p: string) => p.replace(/\(.*?\)/g, "").trim();
  if (parts.length > 1 && parts.every((p) => SLASH_SPLIT.has(base(p)))) return parts;
  return [token];
}

export function parseIngredients(text: string): string[] {
  if (!text) return [];
  const t = text
    .replace(/\r?\n/g, ", ")
    .replace(/^\s*(ingredients?|ingr[eé]dients?|inci)\s*[:\-]\s*/i, "")
    .replace(/\*+/g, "")
    .replace(/_/g, "")
    .replace(/\s+/g, " ");
  // split on commas, semicolons, and periods that are not decimal points
  const raw = t.split(/[,;]|\.(?!\d)|\s\(and\)\s|\s&\s/i);
  const out: string[] = [];
  for (let tok of raw) {
    tok = tok
      .toLowerCase()
      .replace(/\(?\s*\d+([.,]\d+)?\s*%\s*\)?/g, " ") // percentages
      .replace(/\s+/g, " ")
      .trim()
      .replace(/^[\s\-:•·]+|[\s\-:•·]+$/g, "")
      .replace(/^and\s+/, "")
      .trim();
    if (!tok || /^[\d\s.%]+$/.test(tok)) continue;
    // "aqua (water)" -> keep both names
    const m = tok.match(/^(aqua|water|eau)\s*\(\s*(aqua|water|eau)\s*\)$/);
    if (m) {
      out.push(m[1], m[2]);
      continue;
    }
    for (const part of splitSlashes(tok)) out.push(part);
  }
  return out;
}

const FRAGRANCE: RegExp[] = [
  /\b(parfum|fragrance|perfume)\b/,
  /^aroma(\s*\(.*\))?$/,
  /\blimonene\b/, /\blinalool\b/, /\bcitronellol\b/, /\bgeraniol\b/,
  /\bhexyl cinnamal\b/, /\bbenzyl salicylate\b/, /\bbenzyl benzoate\b/,
  /\beugenol\b/, /\bcoumarin\b/, /\bcitral\b/, /\bamyl cinnamal\b/,
  /\balpha-isomethyl ionone\b/, /\bbutylphenyl methylpropional\b/,
  /\bhydroxycitronellal\b/, /\bcinnamal\b/, /\bfarnesol\b/, /\bbenzyl cinnamate\b/,
  /\bhydroxyisohexyl 3-cyclohexene carboxaldehyde\b/,
];
// Essential oils: must be an oil entry for a known fragrance plant.
const ESSENTIAL_OIL_PLANTS =
  /(lavender|lavandula|\brose\b|rosa damascena|lemon|citrus limon|orange peel|citrus aurantium dulcis|bergamot|bergamia|peppermint|mentha piperita|eucalyptus|tea tree|melaleuca|ylang|cananga|geranium|pelargonium)/;
const OIL_WORD = /\boil\b/;

const RETINOIDS: RegExp[] = [
  /\bretinol\b/, /\bretinal\b/, /\bretinaldehyde\b/, /\bretinyl palmitate\b/,
  /\bretinyl acetate\b/, /\bretinyl retinoate\b/, /\bhydroxypinacolone retinoate\b/,
  /\badapalene\b/, /\btretinoin\b/,
];
const DARK_SPOT: RegExp[] = [
  /\bniacinamide\b/, /\bascorbic acid\b/, /\bascorbyl glucoside\b/,
  /\bsodium ascorbyl phosphate\b/, /\bmagnesium ascorbyl phosphate\b/,
  /\bascorbyl tetraisopalmitate\b/, /\btetrahexyldecyl ascorbate\b/,
  /\bazelaic acid\b/, /\barbutin\b/, /\btranexamic acid\b/, /\bkojic acid\b/,
  /\bglycyrrhiza glabra\b/, /\blicorice\b/, /\bliquorice\b/, /\bhexylresorcinol\b/,
];
const EXFOLIANTS: RegExp[] = [
  /(?<!capryloyl )\bsalicylic acid\b/, /\bglycolic acid\b/, /\blactic acid\b(?!\s*\/\s*glycolic acid copolymer)/,
  /\bmandelic acid\b/, /\bgluconolactone\b/,
];
const SOOTHING: RegExp[] = [
  /\bceramide (np|ap|eop)\b/, /\b(dex)?panthenol\b/, /\ballantoin\b/,
  /\bcolloidal oatmeal\b/, /\bavena sativa\b/, /\bcentella asiatica\b/,
  /\bmadecassoside\b/, /\bbisabolol\b/, /\bsqualane\b/, /\bglycerin\b/,
  /\bhyaluronate\b/, /\bhyaluronic acid\b/,
];

function isFragrance(i: string): boolean {
  if (FRAGRANCE.some((r) => r.test(i))) return true;
  if (/seed oil|rosehip|rose hip/.test(i)) return false; // carrier oils, not fragrance
  return OIL_WORD.test(i) && ESSENTIAL_OIL_PLANTS.test(i);
}
const any = (list: RegExp[]) => (i: string) => list.some((r) => r.test(i));
const uniq = (a: string[]) => [...new Set(a)];

export function classify(ingredients: string[]): IngredientClasses {
  const norm = ingredients.map((x) => x.toLowerCase().trim()).filter(Boolean);
  return {
    fragrance: uniq(norm.filter(isFragrance)),
    retinoids: uniq(norm.filter(any(RETINOIDS))),
    darkSpotActives: uniq(norm.filter(any(DARK_SPOT))),
    exfoliants: uniq(norm.filter(any(EXFOLIANTS))),
    soothing: uniq(norm.filter(any(SOOTHING))),
  };
}
