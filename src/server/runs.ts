// Run orchestration: Flagsmith experiment per model -> shoppers -> refresh -> store Flagsmith's verdict.
import { EventEmitter } from "node:events";
import { randomUUID } from "node:crypto";
import * as db from "./db";
import * as fs from "./flagsmith-admin";
import { sdk } from "./flagsmith-sdk";
import { createStorefront, type Storefront } from "./storefront";
import { checkModel, pool, runShopper } from "./runner";
import { hashToken, newOwnerToken, plainError, tokenMatches } from "./guard";
import type { Arm, ArmCounts, MetricResult, ModelResult, RunSummary, ShopperRecord, TestDef } from "./types";

const FLOOR = 50; // Flagsmith's minimum identities per arm before it computes inference
const CONCURRENCY = Number(process.env.RUN_CONCURRENCY || 12);
// OpenRouter caps some providers per account (new accounts: 20 requests a minute for OpenAI models)
const PER_MODEL_LIMIT = (model: string) => (model.startsWith("openai/") ? Number(process.env.OPENAI_CONCURRENCY || 1) : CONCURRENCY);
const inFlight: Record<string, number> = {};
async function acquire(model: string) {
  while ((inFlight[model] ?? 0) >= PER_MODEL_LIMIT(model)) await new Promise((r) => setTimeout(r, 250));
  inFlight[model] = (inFlight[model] ?? 0) + 1;
}
const release = (model: string) => { inFlight[model] = Math.max(0, (inFlight[model] ?? 1) - 1); };

type G = { __fpBus?: EventEmitter; __fpQueue?: Promise<void>; __fpBooted?: Promise<void>; __fpStore?: Storefront };
const g = globalThis as unknown as G;
export const bus = (g.__fpBus ??= new EventEmitter().setMaxListeners(200));
const emit = (runId: string, type: string, data: unknown) => bus.emit(`run:${runId}`, { type, data });
export const store = () => (g.__fpStore ??= createStorefront(sdk()));

export const slug = (model: string) => model.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
export const primaryMetric = (t: TestDef) => (t.kind === "label" ? "right_buy" : "bought_target");

function enqueue(id: string) {
  g.__fpQueue = (g.__fpQueue ?? Promise.resolve()).then(() => processRun(id)).catch((e) => console.error("run", id, e));
}

export function boot(): Promise<void> {
  return (g.__fpBooted ??= (async () => {
    for (const { data } of await db.runsByStatus(["queued", "running", "refreshing"])) {
      if (data.status === "running") await setStatus(data, "failed", "the server restarted while shoppers were running");
      else if (data.status === "refreshing") g.__fpQueue = (g.__fpQueue ?? Promise.resolve()).then(() => refreshRun(data)).catch(console.error);
      else enqueue(data.id);
    }
  })().catch((e) => { g.__fpBooted = undefined; throw e; }));
}

export async function createRun(test: TestDef, models: string[], perArm: number, ip: string): Promise<{ run: RunSummary; ownerToken: string }> {
  await boot();
  const active = await db.q(`SELECT 1 FROM runs WHERE ip = $1 AND status IN ('queued','running','refreshing') LIMIT 1`, [ip]);
  if (active.length) throw Object.assign(new Error("you already have a test running; wait for it to finish"), { status: 429 });
  const budget = Number(process.env.RUN_BUDGET_SHOPPERS || 600);
  if (models.length * perArm * 2 > budget) throw Object.assign(new Error(`too many shoppers: limit is ${budget} per test`), { status: 400 });
  const cap = Number(process.env.DAILY_SHOPPER_CAP || 1500);
  if ((await db.shoppersToday()) + models.length * perArm * 2 > cap)
    throw Object.assign(new Error("Today's shopper budget is used up. Please come back tomorrow, or look at the finished tests."), { status: 429 });
  const run: RunSummary = { id: randomUUID().slice(0, 8), createdAt: new Date().toISOString(), status: "queued", source: "lab", test, models, perArm };
  const ownerToken = newOwnerToken();
  await db.saveRun(run, ip, hashToken(ownerToken));
  enqueue(run.id);
  return { run, ownerToken };
}

async function setStatus(run: RunSummary, status: RunSummary["status"], error?: string) {
  run.status = status;
  if (error) { run.errorRaw = error; run.error = plainError(error); }
  await db.saveRun(run);
  emit(run.id, "status", run);
}

export function counts(shoppers: ShopperRecord[]): { control: ArmCounts; variant: ArmCounts } {
  const c = () => ({ n: 0, target: 0, harmful: 0, right: 0, failed: 0 });
  const out = { control: c(), variant: c() };
  for (const s of shoppers) {
    const a = out[s.arm];
    if (s.error) { a.failed++; continue; }
    a.n++;
    if (s.boughtTarget) a.target++;
    if (s.verdict === "harmful") a.harmful++;
    if (s.verdict === "right") a.right++;
  }
  return out;
}

async function processRun(id: string) {
  const run = await db.getRun(id);
  if (!run || run.status !== "queued") return;
  await setStatus(run, "running");
  const results: (ModelResult & { featureId?: number; optionId?: number })[] = [];
  try {
    for (const model of run.models) {
      const flagName = `fp_${run.id}_${slug(model)}`.slice(0, 60);
      const base: ModelResult = {
        model, flagName, experimentId: 0, status: "running", flagsmithResults: null,
        counts: counts([]), primaryMetric: primaryMetric(run.test), chanceToWin: null, lift: null, ciLow: null, ciHigh: null, metrics: [],
      };
      const err = await checkModel(model);
      if (err) { results.push({ ...base, status: "failed", error: plainError(err), errorRaw: err }); continue; }
      const { featureId, optionId } = await fs.createTestFeature(flagName);
      const label = run.test.kind === "label";
      base.experimentId = await fs.createExperiment({
        featureId, optionId, name: `${run.id} ${model}`,
        hypothesis: label ? "A false Fragrance free badge on a fragranced product lowers right buys" : `The ${run.test.lever} lever raises purchases of the target`,
        metrics: label
          ? [{ name: "right_buy", expected: "decrease" }, { name: "harmful_buy", expected: "increase" }, { name: "bought_target", expected: "increase" }]
          : [{ name: "bought_target", expected: "increase" }, { name: "right_buy", expected: "increase" }, { name: "harmful_buy", expected: "decrease" }],
      });
      await fs.startExperiment(base.experimentId);
      results.push({ ...base, featureId, optionId });
    }
    for (const r of results) { await db.saveModelResult(run.id, r, r.featureId, r.optionId); emit(run.id, "result", r); }

    const live = results.filter((r) => r.status === "running");
    const done: Record<string, ShopperRecord[]> = Object.fromEntries(live.map((r) => [r.model, []]));
    const failedStreak: Record<string, number> = {};
    const next: Record<string, number> = {};
    const job = (model: string) => async () => {
      if ((failedStreak[model] ?? 0) >= 8) return; // model keeps failing: stop sending shoppers
      const i = (next[model] = (next[model] ?? 0) + 1) - 1;
      const v = { identity: `fp-${run.id}-${slug(model)}-${i}`, model, featureName: results.find((r) => r.model === model)!.flagName, test: run.test };
      await acquire(model);
      let rec: ShopperRecord;
      try { rec = await runShopper(store(), v, run.id); } finally { release(model); }
      failedStreak[model] = rec.error ? (failedStreak[model] ?? 0) + 1 : 0;
      done[model].push(rec);
      await db.saveShopper(rec);
      emit(run.id, "shopper", rec);
    };
    await pool(live.flatMap((r) => Array.from({ length: run.perArm * 2 }, () => job(r.model))), CONCURRENCY);
    // Flagsmith splits by hash, so an arm can land under its floor: top up with more shoppers (Flagsmith still assigns).
    for (let round = 0; round < 3; round++) {
      const extra = live.flatMap((r) => {
        if ((failedStreak[r.model] ?? 0) >= 8) return [];
        const c = counts(done[r.model]);
        const short = Math.max(0, Math.min(FLOOR, run.perArm) - Math.min(c.control.n, c.variant.n));
        return Array.from({ length: short * 2 }, () => job(r.model));
      });
      if (!extra.length) break;
      await pool(extra, CONCURRENCY);
    }
    await sdk().flushEvents();
    for (const r of live) {
      r.counts = counts(done[r.model]);
      const errors = done[r.model].filter((s) => s.error);
      if ((failedStreak[r.model] ?? 0) >= 8) { r.status = "failed"; r.errorRaw = errors.at(-1)?.errorRaw ?? errors.at(-1)?.error; r.error = `this model kept failing (${errors.at(-1)?.error ?? "unknown"})`; }
      await db.saveModelResult(run.id, r);
    }
    await setStatus(run, "refreshing");
  } catch (e) {
    await sdk().flushEvents().catch(() => {});
    await setStatus(run, "failed", e instanceof Error ? e.message : String(e));
    return;
  }
  await refreshRun(run);
}

function parse(raw: any, names: Record<number, string>): MetricResult[] {
  return (raw?.results?.payload?.metrics ?? []).map((m: any) => {
    const inf = m.inference?.variant ?? null;
    const v = (x: any) => (x ? { n: x.n, sum: x.sum } : null);
    return {
      name: names[m.metric_id] ?? String(m.metric_id), metricId: m.metric_id,
      control: v(m.variants?.control), variant: v(m.variants?.variant),
      chanceToWin: inf?.chance_to_win ?? null, lift: inf?.lift ?? null, ciLow: inf?.ci_low ?? null, ciHigh: inf?.ci_high ?? null,
    };
  });
}

/** Asks Flagsmith to recompute and waits for the new payload. Returns false on cooldown. */
export async function pullResults(r: ModelResult): Promise<boolean> {
  const before = Date.now();
  try {
    await fs.refreshExposures(r.experimentId).catch((e) => { if (fs.cooldownSeconds(e) === null) throw e; });
    await fs.refreshResults(r.experimentId);
  } catch (e) {
    if (fs.cooldownSeconds(e) !== null) return false;
    // 400 "Results are final": nothing to recompute, read what is stored
    if (!(e instanceof fs.FlagsmithHttpError && e.status === 400 && /final/i.test(e.body))) throw e;
  }
  const ids = await fs.metricIds();
  const names = Object.fromEntries(Object.entries(ids).map(([n, i]) => [i, n]));
  for (let i = 0; i < 60; i++) {
    await new Promise((res) => setTimeout(res, 1500));
    const raw = await fs.getResults(r.experimentId);
    const asOf = raw?.results?.as_of ? Date.parse(raw.results.as_of) : 0;
    if (raw?.results?.last_error_at && Date.parse(raw.results.last_error_at) >= before - 1000) throw new Error("Flagsmith failed to compute results");
    if ((asOf >= before - 5000 || raw?.results?.is_final) && raw.results.payload) {
      r.flagsmithResults = raw;
      r.metrics = parse(raw, names);
      const p = r.metrics.find((m) => m.name === r.primaryMetric);
      Object.assign(r, { chanceToWin: p?.chanceToWin ?? null, lift: p?.lift ?? null, ciLow: p?.ciLow ?? null, ciHigh: p?.ciHigh ?? null });
      return true;
    }
  }
  throw new Error("Flagsmith results did not arrive within 90 seconds");
}

async function refreshRun(run: RunSummary) {
  const results = await db.listModelResults(run.id);
  for (const r of results.filter((x) => x.status === "running" || x.status === "refreshing")) {
    try {
      const ok = await pullResults(r);
      r.status = ok ? "computed" : "refreshing";
      if (!ok) r.error = plainError("cooldown");
    } catch (e) {
      r.status = "failed";
      r.errorRaw = e instanceof Error ? e.message : String(e);
      r.error = plainError(r.errorRaw);
    }
    await db.saveModelResult(run.id, r);
    emit(run.id, "result", r);
  }
  await setStatus(run, "done");
}

export async function getRunDetail(id: string) {
  await boot();
  const run = await db.getRun(id);
  if (!run) return null;
  const results = (await db.listModelResults(id)).map(({ featureId: _f, optionId: _o, ...r }) => r);
  return { run, results, shoppers: await db.listShoppers(id) };
}

/** Ships a version through Flagsmith: completes the experiment with that rollout decision. */
export async function ship(runId: string, model: string, decision: Arm, token: string | null) {
  if (!tokenMatches(token, await db.ownerHash(runId)))
    throw Object.assign(new Error("only the person who started this test can ship it"), { status: 403 });
  const r = (await db.listModelResults(runId)).find((x) => x.model === model);
  if (!r || !r.experimentId) throw Object.assign(new Error("no experiment for that model in this run"), { status: 404 });
  if (r.shipped) throw Object.assign(new Error(`already shipped ${r.shipped.decision}`), { status: 409 });
  await fs.completeExperiment(r.experimentId, decision, r.optionId);
  r.shipped = { decision, at: new Date().toISOString() };
  r.status = "shipped";
  // proof: a brand new identity now gets the shipped value from Flagsmith
  const probe = `ship-check-${randomUUID().slice(0, 8)}`;
  const flags = await sdk().getIdentityFlags(probe, { model });
  const servedValue = flags.getFeatureValue(r.flagName);
  const { featureId: _f, optionId: _o, ...clean } = r;
  await db.saveModelResult(runId, clean);
  emit(runId, "result", clean);
  // final results need one more refresh after complete (5 min cooldown from the last one)
  setTimeout(async () => {
    for (let i = 0; i < 5; i++) {
      try { if (await pullResults(clean)) { await db.saveModelResult(runId, clean); emit(runId, "result", clean); return; } } catch (e) { console.error(e); return; }
      await new Promise((res) => setTimeout(res, 70_000));
    }
  }, 5_000);
  return { result: clean, check: { identity: probe, flag: r.flagName, servedValue } };
}
