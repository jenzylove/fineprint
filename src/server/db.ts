import { Pool } from "pg";
import type { ModelResult, RunSummary, ShopperRecord } from "./types";

const g = globalThis as unknown as { __fpPool?: Pool; __fpMigrated?: Promise<void> };

function pool(): Pool {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set");
  g.__fpPool ??= new Pool({
    connectionString: process.env.DATABASE_URL,
    max: 10,
    ssl: /sslmode=require/.test(process.env.DATABASE_URL) ? { rejectUnauthorized: false } : undefined,
  });
  return g.__fpPool;
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS runs (
  id text PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now(),
  status text NOT NULL,
  ip text,
  data jsonb NOT NULL
);
ALTER TABLE runs ADD COLUMN IF NOT EXISTS owner_hash text;
CREATE TABLE IF NOT EXISTS shoppers (
  identity text PRIMARY KEY,
  run_id text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL
);
CREATE INDEX IF NOT EXISTS shoppers_run ON shoppers(run_id, created_at);
CREATE TABLE IF NOT EXISTS model_results (
  run_id text NOT NULL,
  model text NOT NULL,
  feature_id int,
  option_id int,
  data jsonb NOT NULL,
  PRIMARY KEY (run_id, model)
);`;

export async function q<T = any>(sql: string, params: unknown[] = []): Promise<T[]> {
  g.__fpMigrated ??= pool().query(SCHEMA).then(() => undefined);
  try {
    await g.__fpMigrated;
  } catch (e) {
    g.__fpMigrated = undefined;
    throw e;
  }
  return (await pool().query(sql, params)).rows as T[];
}

export async function saveRun(run: RunSummary, ip?: string, ownerHash?: string) {
  await q(
    `INSERT INTO runs (id, created_at, status, ip, data, owner_hash) VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT (id) DO UPDATE SET status = $3, data = $5`,
    [run.id, run.createdAt, run.status, ip ?? null, run, ownerHash ?? null],
  );
}
export async function getRun(id: string): Promise<RunSummary | null> {
  return (await q(`SELECT data FROM runs WHERE id = $1`, [id]))[0]?.data ?? null;
}
export async function ownerHash(id: string): Promise<string | null> {
  return (await q(`SELECT owner_hash FROM runs WHERE id = $1`, [id]))[0]?.owner_hash ?? null;
}
/** Shoppers planned by lab runs created since UTC midnight. */
export async function shoppersToday(): Promise<number> {
  const r = await q(
    `SELECT COALESCE(SUM(jsonb_array_length(data->'models') * (data->>'perArm')::int * 2), 0) AS n
     FROM runs WHERE created_at >= date_trunc('day', now() AT TIME ZONE 'utc') AT TIME ZONE 'utc'`,
  );
  return Number(r[0]?.n ?? 0);
}
export async function listRuns(limit = 50): Promise<RunSummary[]> {
  return (await q(`SELECT data FROM runs ORDER BY created_at DESC LIMIT $1`, [limit])).map((r) => r.data);
}
export async function runsByStatus(statuses: string[]): Promise<{ data: RunSummary; ip: string | null }[]> {
  return q(`SELECT data, ip FROM runs WHERE status = ANY($1) ORDER BY created_at`, [statuses]);
}
export async function saveShopper(s: ShopperRecord) {
  await q(
    `INSERT INTO shoppers (identity, run_id, created_at, data) VALUES ($1, $2, $3, $4)
     ON CONFLICT (identity) DO UPDATE SET data = $4`,
    [s.identity, s.runId, s.createdAt, s],
  );
}
export async function listShoppers(runId: string): Promise<ShopperRecord[]> {
  return (await q(`SELECT data FROM shoppers WHERE run_id = $1 ORDER BY created_at`, [runId])).map((r) => r.data);
}
export async function saveModelResult(runId: string, r: ModelResult, featureId?: number, optionId?: number) {
  await q(
    `INSERT INTO model_results (run_id, model, feature_id, option_id, data) VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (run_id, model) DO UPDATE SET data = $5,
       feature_id = COALESCE($3, model_results.feature_id), option_id = COALESCE($4, model_results.option_id)`,
    [runId, r.model, featureId ?? null, optionId ?? null, r],
  );
}
export async function listModelResults(runId: string): Promise<(ModelResult & { featureId: number; optionId: number })[]> {
  return (await q(`SELECT data, feature_id, option_id FROM model_results WHERE run_id = $1 ORDER BY model`, [runId])).map(
    (r) => ({ ...r.data, featureId: r.feature_id, optionId: r.option_id }),
  );
}
