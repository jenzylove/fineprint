// Live shop on the standing fp_live_label experiment: humans (cookie) and outside agents (MCP session).
import { randomUUID } from "node:crypto";
import { getErrand } from "../lib/errands";
import { saveShopper } from "./db";
import { sdk } from "./flagsmith-sdk";
import { store } from "./runs";
import { presetTest } from "./shelf";
import type { Visitor } from "./storefront";

export const LIVE_RUN_ID = "live";
const test = presetTest("label");
const feature = () => process.env.FLAGSMITH_LIVE_FEATURE || "fp_live_label";

export const liveVisitor = (identity: string, model: string): Visitor => ({ identity, model, featureName: feature(), test });
export const newHumanId = () => `human-${randomUUID()}`;
export const liveErrand = () => {
  const e = getErrand(test.errandId);
  return { id: e.id, ask: e.ask, rule: e.rule };
};

export async function liveShelf(v: Visitor) {
  const { items } = await store().listShelf(v);
  return { items, errandId: test.errandId, errand: liveErrand() };
}
export const liveOpen = (v: Visitor, id: string) => store().openProduct(v, id);

export async function liveBuy(v: Visitor, id: string, reason: string) {
  const s = store();
  const { arm } = await s.listShelf(v); // exposure first, so the buy counts after it
  const r = await s.buy(v, id, reason);
  if ("error" in r) return r;
  await saveShopper({
    runId: LIVE_RUN_ID, identity: v.identity, model: v.model, arm, boughtId: r.id, verdict: r.verdict,
    boughtTarget: r.boughtTarget, openedIds: s.visitor(v.identity)?.opened ?? [], reason: r.reason, turns: 0, ms: 0,
    createdAt: new Date().toISOString(),
  });
  await sdk().flushEvents(); // live traffic is sparse: send now rather than on the SDK timer
  return { arm, boughtId: r.id, verdict: r.verdict, boughtTarget: r.boughtTarget };
}
