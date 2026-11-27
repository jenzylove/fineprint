// Engine types come from src/server/types.ts; UI only shapes below.

export type {
  Verdict, TestKind, Lever, Arm, ShelfItem, TestDef, RunSummary, ShopperRecord, ArmCounts, ModelResult, MetricResult,
} from "@/server/types";
import type { RunSummary, ShelfItem, TestDef, ModelResult, ShopperRecord, Arm, Verdict } from "@/server/types";
export type RunStatus = RunSummary["status"];

export interface RunDetail {
  run: RunSummary;
  results: ModelResult[];
  shoppers: ShopperRecord[];
}

/** A catalogue product with its real ingredients (GET /api/catalog/:id). */
export interface CatalogProduct {
  id: string;
  code?: string;
  name: string;
  brand: string;
  imageUrl?: string | null;
  sourceUrl: string;
  ingredientsText: string;
  ingredients: string[];
  classes: {
    fragrance: string[];
    retinoids: string[];
    darkSpotActives: string[];
    exfoliants: string[];
    soothing: string[];
  };
}

/** GET /api/shelf?preset=... */
export interface ShelfPreview {
  test?: TestDef;
  items: ShelfItem[];
  /** Version B listing, when the engine returns it. */
  variantItems?: ShelfItem[];
}

/** GET /api/shop/shelf (live shop, humans). Arm is only revealed after a buy. */
export interface ShopShelf {
  items: ShelfItem[];
  errandId?: string;
}

export interface ShopBuyResult {
  arm: Arm;
  boughtId: string;
  verdict?: Verdict | null;
}
