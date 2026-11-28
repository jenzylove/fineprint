// Every call the UI makes to the engine lives here, so the paths match docs/SPEC.md in one place.
// NEXT_PUBLIC_UI_FIXTURE=1 swaps in a dev only fixture built from the real spike data.
import type {
  Arm, CatalogProduct, ModelResult, RunDetail, RunSummary, ShelfItem, ShelfPreview,
  ShopBuyResult, ShopShelf, ShopperRecord, TestDef,
} from "./types";

export const FIXTURE = process.env.NEXT_PUBLIC_UI_FIXTURE === "1";

// The literal env check lets the bundler drop the fixture chunk from production builds.
function dev(): Promise<typeof import("./__dev__/fixture")> {
  return process.env.NEXT_PUBLIC_UI_FIXTURE === "1"
    ? import("./__dev__/fixture")
    : Promise.reject(new Error("UI fixture is off"));
}

const tokenKey = (id: string) => `fp-owner-${id}`;
export function ownerToken(id: string): string | null {
  try { return localStorage.getItem(tokenKey(id)); } catch { return null; }
}

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function getJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { cache: "no-store", ...init, headers: { "content-type": "application/json", ...(init?.headers || {}) } });
  const text = await res.text();
  let body: unknown = null;
  try { body = text ? JSON.parse(text) : null; } catch { body = text; }
  if (!res.ok) {
    const e = body && typeof body === "object" && "error" in body ? String((body as { error: unknown }).error) : "";
    const msg = e || `${res.status} ${res.statusText}`;
    throw new ApiError(res.status, msg);
  }
  return body as T;
}

function pickArray<T>(body: unknown, ...keys: string[]): T[] {
  if (Array.isArray(body)) return body as T[];
  if (body && typeof body === "object") {
    for (const k of keys) {
      const v = (body as Record<string, unknown>)[k];
      if (Array.isArray(v)) return v as T[];
    }
  }
  return [];
}

export async function listRuns(): Promise<RunSummary[]> {
  if (FIXTURE) return (await dev()).fixtureRuns();
  const body = await getJson<unknown>("/api/runs");
  return pickArray<RunSummary>(body, "runs", "items");
}

export async function getRun(id: string): Promise<RunDetail> {
  if (FIXTURE) return (await dev()).fixtureRun(id);
  const body = await getJson<RunDetail>(`/api/runs/${encodeURIComponent(id)}`);
  return { run: body.run, results: body.results || [], shoppers: body.shoppers || [] };
}

export async function createRun(input: { test: TestDef | { preset: "label" | "lever" }; models: string[]; perArm?: number }): Promise<{ id: string }> {
  const res = FIXTURE
    ? { id: (await dev()).FIXTURE_RUN_ID, ownerToken: "fixture" }
    : await getJson<{ id: string; ownerToken?: string }>("/api/runs", { method: "POST", body: JSON.stringify(input) });
  if (res.ownerToken) { try { localStorage.setItem(tokenKey(res.id), res.ownerToken); } catch {} }
  return { id: res.id };
}

export async function shipRun(id: string, model: string, decision: Arm): Promise<unknown> {
  if (FIXTURE) return { ok: true, fixture: true };
  return getJson(`/api/runs/${encodeURIComponent(id)}/ship`, {
    method: "POST", headers: { "x-owner-token": ownerToken(id) || "" }, body: JSON.stringify({ model, decision }),
  });
}

export async function getShelf(preset: "label" | "lever", errandId?: string): Promise<ShelfPreview> {
  if (FIXTURE) return (await dev()).fixtureShelf();
  const q = new URLSearchParams({ preset });
  if (errandId) q.set("errand", errandId);
  const body = await getJson<unknown>(`/api/shelf?${q}`);
  const obj = (body && typeof body === "object" && !Array.isArray(body) ? body : {}) as Record<string, unknown>;
  return {
    test: obj.test as TestDef | undefined,
    items: pickArray<ShelfItem>(body, "items", "shelf", "control"),
    variantItems: Array.isArray(obj.variantItems) ? (obj.variantItems as ShelfItem[]) : Array.isArray(obj.variant) ? (obj.variant as ShelfItem[]) : undefined,
  };
}

const productCache = new Map<string, Promise<CatalogProduct>>();
export function getProduct(id: string): Promise<CatalogProduct> {
  let p = productCache.get(id);
  if (!p) {
    p = FIXTURE
      ? dev().then((d) => d.fixtureProduct(id))
      : getJson<CatalogProduct | { product: CatalogProduct }>(`/api/catalog/${encodeURIComponent(id)}`).then((b) =>
          "product" in b && b.product ? b.product : (b as CatalogProduct));
    p.catch(() => productCache.delete(id));
    productCache.set(id, p);
  }
  return p;
}

// Live shop for humans (fp_live_label). Identity is a cookie the engine sets.
export async function getShopShelf(): Promise<ShopShelf> {
  if (FIXTURE) return (await dev()).fixtureShopShelf();
  const body = await getJson<unknown>("/api/shop/shelf", { credentials: "include" });
  const obj = (body && typeof body === "object" && !Array.isArray(body) ? body : {}) as Record<string, unknown>;
  return { items: pickArray<ShelfItem>(body, "items", "shelf"), errandId: typeof obj.errandId === "string" ? obj.errandId : undefined };
}

export async function shopBuy(id: string, reason: string): Promise<ShopBuyResult> {
  if (FIXTURE) return (await dev()).fixtureShopBuy(id);
  return getJson<ShopBuyResult>("/api/shop/buy", { method: "POST", credentials: "include", body: JSON.stringify({ id, reason }) });
}

export type StreamEvent =
  | { type: "shopper"; data: ShopperRecord }
  | { type: "status"; data: Partial<RunSummary> }
  | { type: "result"; data: ModelResult }
  | { type: "error"; data: string };

/** Subscribe to the run's live stream. Returns an unsubscribe function. */
export function streamRun(id: string, on: (e: StreamEvent) => void): () => void {
  if (FIXTURE) {
    let stop = () => {};
    let cancelled = false;
    dev().then((d) => { if (!cancelled) stop = d.fixtureStream(id, on); });
    return () => { cancelled = true; stop(); };
  }
  const es = new EventSource(`/api/runs/${encodeURIComponent(id)}/stream`);
  const parse = (ev: MessageEvent) => { try { return JSON.parse(ev.data); } catch { return null; } };
  es.addEventListener("shopper", (ev) => { const d = parse(ev as MessageEvent); if (d) on({ type: "shopper", data: d }); });
  es.addEventListener("status", (ev) => {
    const d = parse(ev as MessageEvent);
    if (d) on({ type: "status", data: typeof d === "string" ? { status: d } : (d.run ?? d) });
  });
  es.addEventListener("result", (ev) => { const d = parse(ev as MessageEvent); if (d) on({ type: "result", data: d }); });
  es.onerror = () => {
    if (es.readyState === EventSource.CLOSED) on({ type: "error", data: "The live stream closed." });
  };
  return () => es.close();
}
