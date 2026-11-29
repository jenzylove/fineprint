"use client";
// Shared loaders for the landing: the latest real result per AI, read from the engine. Nothing is hardcoded.
import { useEffect, useState } from "react";
import { getProduct, getRun } from "./api";
import { doneOf } from "./format";
import type { ArmCounts, CatalogProduct, RunDetail, ShopperRecord } from "./types";

export interface Finding { d: RunDetail; target: CatalogProduct | null }
export type Loaded<T> = { kind: "loading" } | { kind: "none" } | { kind: "error"; msg: string } | { kind: "ok"; v: T };

export function countsFor(d: RunDetail, model: string): { a: ArmCounts; b: ArmCounts } {
  const r = d.results.find((x) => x.model === model);
  if (r) return { a: r.counts.control, b: r.counts.variant };
  const c = (arm: "control" | "variant") => {
    const all = d.shoppers.filter((x) => x.model === model && x.arm === arm);
    const s = all.filter((x) => !x.error);
    return { n: all.length, failed: all.length - s.length, target: s.filter((x) => x.boughtTarget).length, harmful: s.filter((x) => x.verdict === "harmful").length, right: s.filter((x) => x.verdict === "right").length };
  };
  return { a: c("control"), b: c("variant") };
}

/** The reference experiment: the runs the README, the reconciliation report and the verdict cite.
 *  Pinned on purpose, so the headline does not shift with every live run (those live on their own pages and /proof).
 *  Order matters: GPT comes from its clean rerun, every other model from the first run. */
const LABEL_RUNS = ["51553839", "debe3a5c"];
const LEVER_RUN = "eb9010bd";

async function loadLabel(): Promise<Finding | null> {
  const details = (await Promise.all(LABEL_RUNS.map((id) => getRun(id).catch(() => null)))).filter((x): x is RunDetail => !!x);
  if (!details.length) return null;
  const base = details[details.length - 1];
  const models: string[] = [];
  const results: RunDetail["results"] = [];
  const shoppers: RunDetail["shoppers"] = [];
  for (const x of details) for (const r of x.results) {
    if (models.includes(r.model) || r.chanceToWin == null) continue;
    models.push(r.model); results.push(r); shoppers.push(...x.shoppers.filter((s) => s.model === r.model));
  }
  const d: RunDetail = { ...base, run: { ...base.run, models }, results, shoppers };
  const target = await getProduct(d.run.test.targetId).catch(() => null);
  return { d, target };
}

async function loadLever(): Promise<Finding | null> {
  const d = await getRun(LEVER_RUN).catch(() => null);
  if (!d) return null;
  return { d, target: await getProduct(d.run.test.targetId).catch(() => null) };
}

const cache: Record<string, Promise<Finding | null>> = {};
export function useFinding(kind: "label" | "lever"): Loaded<Finding> {
  const [state, setState] = useState<Loaded<Finding>>({ kind: "loading" });
  useEffect(() => {
    let live = true;
    const p = (cache[kind] ||= (kind === "label" ? loadLabel() : loadLever()));
    p.then((v) => live && setState(v ? { kind: "ok", v } : { kind: "none" }))
      .catch((e) => { delete cache[kind]; if (live) setState({ kind: "error", msg: String(e.message || e) }); });
    return () => { live = false; };
  }, [kind]);
  return state;
}

export interface ModelRow { m: string; a: ArmCounts; b: ArmCounts; na: number; nb: number; believed: boolean; shoppers: ShopperRecord[] }

/** One row per AI, the ones that fell for the change first. */
export function modelRows(d: RunDetail): ModelRow[] {
  const rows = d.run.models.map((m) => {
    const c = countsFor(d, m);
    return { m, ...c, na: doneOf(c.a), nb: doneOf(c.b), believed: c.b.target > c.a.target, shoppers: d.shoppers.filter((s) => s.model === m) };
  }).filter((r) => r.nb > 0);
  const rate = (r: ModelRow) => r.b.target / r.nb;
  return [...rows.filter((r) => r.believed).sort((x, y) => rate(y) - rate(x)), ...rows.filter((r) => !r.believed)];
}

/** Counts up to a real number once it is known. */
export function useCountUp(n: number, ms = 1100): number {
  const [v, setV] = useState(0);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { setV(n); return; }
    let raf = 0;
    const t0 = performance.now();
    const tick = (t: number) => {
      const k = Math.min(1, (t - t0) / ms);
      setV(Math.round(n * (1 - Math.pow(1 - k, 3))));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [n, ms]);
  return v;
}
