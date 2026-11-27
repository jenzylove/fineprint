// Flagsmith admin REST client. Shapes per docs/spikes/flagsmith-pipeline.md.
import type { Arm } from "./types";

function cfg() {
  const base = process.env.FLAGSMITH_API_URL, env = process.env.FLAGSMITH_ENVIRONMENT_KEY;
  const token = process.env.FLAGSMITH_ADMIN_TOKEN, project = process.env.FLAGSMITH_PROJECT_ID;
  if (!base || !env || !token || !project) throw new Error("Flagsmith env missing (FLAGSMITH_API_URL, FLAGSMITH_ENVIRONMENT_KEY, FLAGSMITH_ADMIN_TOKEN, FLAGSMITH_PROJECT_ID)");
  return { base: base.replace(/\/?$/, "/"), env, token, project };
}

export class FlagsmithHttpError extends Error {
  constructor(public status: number, public body: string, msg: string) { super(msg); }
}

async function api(method: string, path: string, body?: unknown): Promise<any> {
  const c = cfg();
  const res = await fetch(c.base + path, {
    method,
    headers: { "Content-Type": "application/json", Authorization: c.token.includes(".") ? `Api-Key ${c.token}` : `Token ${c.token}` },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok) throw new FlagsmithHttpError(res.status, text, `Flagsmith ${method} ${path} -> ${res.status} ${text.slice(0, 300)}`);
  return text ? JSON.parse(text) : null;
}
const list = (r: any): any[] => (Array.isArray(r) ? r : r?.results ?? []);
const envPath = (p: string) => `environments/${cfg().env}/${p}`;

let metricCache: Record<string, number> | null = null;
export async function metricIds(): Promise<Record<string, number>> {
  if (metricCache) return metricCache;
  const out: Record<string, number> = {};
  for (const m of list(await api("GET", envPath("experiment-metrics/")))) out[m.name] = m.id;
  for (const n of ["right_buy", "harmful_buy", "bought_target"])
    if (!out[n]) throw new Error(`Flagsmith metric ${n} missing; run scripts/setup-flagsmith.ts`);
  return (metricCache = out);
}

/** Creates a multivariate feature: value "control", one option keyed "variant". */
export async function createTestFeature(name: string): Promise<{ featureId: number; optionId: number }> {
  const p = cfg().project;
  const f = await api("POST", `projects/${p}/features/`, { name, initial_value: "control", default_enabled: true });
  const o = await api("POST", `projects/${p}/features/${f.id}/mv-options/`, {
    feature: f.id, type: "unicode", string_value: "variant", key: "variant", default_percentage_allocation: 0,
  });
  return { featureId: f.id, optionId: o.id };
}

export async function createExperiment(a: {
  featureId: number; optionId: number; name: string; hypothesis: string;
  metrics: { name: string; expected: "increase" | "decrease" }[];
}): Promise<number> {
  const ids = await metricIds();
  const e = await api("POST", envPath("experiments/"), {
    feature: a.featureId, name: a.name, hypothesis: a.hypothesis,
    metrics: a.metrics.map((m) => ({ metric: ids[m.name], expected_direction: m.expected })),
    experiment_rollout: {
      enabled: true, rollout_percentage: 100,
      feature_state_value: { type: "string", value: "control" },
      multivariate_feature_state_values: [{ multivariate_feature_option: a.optionId, percentage_allocation: 50 }],
    },
  });
  return e.id;
}

export const startExperiment = (id: number) => api("POST", envPath(`experiments/${id}/start/`));
export const refreshResults = (id: number) => api("POST", envPath(`experiments/${id}/results/refresh/`));
export const refreshExposures = (id: number) => api("POST", envPath(`experiments/${id}/exposures/refresh/`));
export const getResults = (id: number) => api("GET", envPath(`experiments/${id}/results/`));
export const getExperiment = (id: number) => api("GET", envPath(`experiments/${id}/`));
export const completeExperiment = (id: number, decision: Arm, optionId: number) =>
  api("POST", envPath(`experiments/${id}/complete/`),
    decision === "variant" ? { rollout_decision: "variant", rollout_variant: optionId } : { rollout_decision: "control" });

/** Seconds left on a 429 refresh cooldown, or null. */
export function cooldownSeconds(e: unknown): number | null {
  if (!(e instanceof FlagsmithHttpError) || e.status !== 429) return null;
  const m = e.body.match(/(\d+) seconds/);
  return m ? Number(m[1]) : 300;
}
