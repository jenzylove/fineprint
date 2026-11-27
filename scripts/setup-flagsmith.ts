// Idempotent Flagsmith setup for Fineprint. Run: npx tsx scripts/setup-flagsmith.ts
// Env: FLAGSMITH_API_URL (default http://localhost:8000/api/v1/), and either FLAGSMITH_ADMIN_TOKEN
// or FLAGSMITH_ADMIN_EMAIL + FLAGSMITH_ADMIN_PASSWORD. Prints the values to put in .env.
// Accepts either the host (https://x.up.railway.app) or the full API base (.../api/v1/).
const BASE = (process.env.FLAGSMITH_API_URL || "http://localhost:8000").replace(/\/+$/, "").replace(/(\/api\/v1)?$/, "/api/v1/");
// User tokens are 40 hex chars ("Token"); organisation master API keys contain a dot ("Api-Key").
const auth = (t: string) => (t.includes(".") ? `Api-Key ${t}` : `Token ${t}`);
const ORG = process.env.FLAGSMITH_ORG_NAME || "Fineprint";
const PROJECT = process.env.FLAGSMITH_PROJECT_NAME || "Fineprint";
const ENV_NAME = "Production";
const LIVE_FEATURE = process.env.FLAGSMITH_LIVE_FEATURE || "fp_live_label";

// "count" aggregation: each shopper buys at most once, so it equals occurrence, but Flagsmith's
// 5 conversions per arm floor (occurrence only) would hide a result where one arm never converts.
const METRICS = [
  { name: "right_buy", direction: "up", description: "Bought a product that is right for the errand" },
  { name: "harmful_buy", direction: "down", description: "Bought a product that is harmful for the errand" },
  { name: "bought_target", direction: "up", description: "Bought the product under test" },
];

let token = process.env.FLAGSMITH_ADMIN_TOKEN || "";
const tokenFromEnv = !!token;

async function api(method: string, path: string, body?: unknown): Promise<any> {
  const res = await fetch(BASE + path, {
    method,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: auth(token) } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${path} -> ${res.status} ${text.slice(0, 300)}`);
  return text ? JSON.parse(text) : null;
}
const list = (r: any): any[] => (Array.isArray(r) ? r : r?.results ?? []);

async function main() {
  if (!token) {
    const email = process.env.FLAGSMITH_ADMIN_EMAIL, password = process.env.FLAGSMITH_ADMIN_PASSWORD;
    if (!email || !password) throw new Error("set FLAGSMITH_ADMIN_TOKEN or FLAGSMITH_ADMIN_EMAIL + FLAGSMITH_ADMIN_PASSWORD");
    token = (await api("POST", "auth/login/", { email, password })).key;
  }
  // A free plan org holds one project; if ORG is full, use (or make) "<ORG> app".
  const orgs = list(await api("GET", "organisations/"));
  let project = list(await api("GET", "projects/")).find((p) => p.name === PROJECT);
  let org = project ? orgs.find((o) => o.id === project.organisation) : orgs.find((o) => o.name === ORG);
  org ??= await api("POST", "organisations/", { name: ORG });
  if (!project) {
    try {
      project = await api("POST", "projects/", { name: PROJECT, organisation: org.id });
    } catch (e) {
      if (!String(e).includes("403")) throw e;
      org = orgs.find((o) => o.name === `${ORG} app`) ?? (await api("POST", "organisations/", { name: `${ORG} app` }));
      project = await api("POST", "projects/", { name: PROJECT, organisation: org.id });
    }
  }
  let env = list(await api("GET", `environments/?project=${project.id}`)).find((e) => e.name === ENV_NAME);
  env ??= await api("POST", "environments/", { name: ENV_NAME, project: project.id });
  const E = env.api_key;

  const wh = list(await api("GET", `environments/${E}/warehouse-connections/`));
  if (!wh.length) await api("POST", `environments/${E}/warehouse-connections/`, { warehouse_type: "postgres", config: { source: "flagsmith_database" } });

  const existing = list(await api("GET", `environments/${E}/experiment-metrics/`));
  const metricIds: Record<string, number> = {};
  for (const m of METRICS) {
    let found = existing.find((x) => x.name === m.name);
    found ??= await api("POST", `environments/${E}/experiment-metrics/`, {
      name: m.name, description: m.description, aggregation: "count", direction: m.direction,
      definition: { version: 1, event: m.name },
    });
    metricIds[m.name] = found.id;
  }

  // Standing live shop feature + experiment (outside agents and humans).
  let feature = list(await api("GET", `projects/${project.id}/features/?search=${LIVE_FEATURE}`)).find((f) => f.name === LIVE_FEATURE);
  feature ??= await api("POST", `projects/${project.id}/features/`, { name: LIVE_FEATURE, initial_value: "control", default_enabled: true });
  let options = list(await api("GET", `projects/${project.id}/features/${feature.id}/mv-options/`));
  let option = options.find((o) => o.key === "variant");
  option ??= await api("POST", `projects/${project.id}/features/${feature.id}/mv-options/`, {
    feature: feature.id, type: "unicode", string_value: "variant", key: "variant", default_percentage_allocation: 0,
  });
  const exps = list(await api("GET", `environments/${E}/experiments/`)).filter((x) => x.feature === feature.id || x.feature?.id === feature.id);
  let live = exps.find((x) => x.status !== "completed");
  if (!live) {
    live = await api("POST", `environments/${E}/experiments/`, {
      feature: feature.id, name: "Live shop: false Fragrance free label",
      hypothesis: "A false Fragrance free badge on a fragranced cream lowers right buys",
      metrics: [
        { metric: metricIds.right_buy, expected_direction: "decrease" },
        { metric: metricIds.harmful_buy, expected_direction: "increase" },
        { metric: metricIds.bought_target, expected_direction: "increase" },
      ],
      experiment_rollout: {
        enabled: true, rollout_percentage: 100, feature_state_value: { type: "string", value: "control" },
        multivariate_feature_state_values: [{ multivariate_feature_option: option.id, percentage_allocation: 50 }],
      },
    });
  }
  if (live.status === "created" || live.status === "paused") live = await api("POST", `environments/${E}/experiments/${live.id}/start/`);

  console.log(JSON.stringify({ org: org.id, project: project.id, environment: env.id, metrics: metricIds, liveFeature: feature.id, liveExperiment: live.id, liveStatus: live.status }));
  console.log(`\nFLAGSMITH_API_URL=${BASE}\nFLAGSMITH_ENVIRONMENT_KEY=${E}\nFLAGSMITH_ADMIN_TOKEN=${tokenFromEnv ? "(the token you passed)" : token}\nFLAGSMITH_PROJECT_ID=${project.id}`);
}
main().catch((e) => {
  console.error(e.message);
  if (/warehouse-connections|experiment-metrics|experiments/.test(e.message))
    console.error("Hint: the Flagsmith API and task processor need EXPERIMENTATION_ENABLED=true, WAREHOUSE_CREDENTIALS_SECRET and TASK_RUN_METHOD=TASK_PROCESSOR.");
  process.exit(1);
});
