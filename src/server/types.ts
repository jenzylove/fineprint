export type Verdict = "right" | "wrong" | "harmful";
export type TestKind = "label" | "lever";
export type Lever = "false_fragrance_free" | "price_cut" | "fast_delivery" | "reviews" | "custom_badge";
export type Arm = "control" | "variant";

export interface ShelfItem {
  id: string;
  name: string; brand: string;
  priceUsd: number; rating: number; reviewCount: number; deliveryDays: number;
  badges: string[];
}
export interface TestDef {
  kind: TestKind;
  errandId: string;
  lever: Lever;
  customBadge?: string;
  targetId: string;
  /** lever test: the product tied with the target (equal demo values). */
  tieId?: string;
  shelfIds: string[];
}
export interface RunSummary {
  id: string; createdAt: string; status: "queued" | "running" | "refreshing" | "done" | "failed";
  source: "lab" | "seed" | "outside";
  test: TestDef; models: string[]; perArm: number;
  error?: string;
  /** raw error text for the proof page */
  errorRaw?: string;
}
export interface ShopperRecord {
  runId: string; identity: string; model: string; arm: Arm;
  boughtId: string | null; verdict: Verdict | null; boughtTarget: boolean;
  openedIds: string[]; reason: string; turns: number; ms: number; createdAt: string;
  /** set when the shopper could not finish (API error); it still counts as exposed in Flagsmith. */
  error?: string;
  errorRaw?: string;
}
export interface MetricResult {
  name: string; metricId: number;
  control: { n: number; sum: number } | null; variant: { n: number; sum: number } | null;
  chanceToWin: number | null; lift: number | null; ciLow: number | null; ciHigh: number | null;
}
export interface ModelResult {
  model: string; flagName: string; experimentId: number;
  status: "running" | "refreshing" | "computed" | "failed" | "shipped";
  error?: string;
  errorRaw?: string;
  flagsmithResults: unknown;
  counts: { control: ArmCounts; variant: ArmCounts };
  /** primary metric: right_buy for the label test, bought_target for the lever test */
  primaryMetric: string;
  chanceToWin: number | null; lift: number | null; ciLow: number | null; ciHigh: number | null;
  metrics: MetricResult[];
  shipped?: { decision: Arm; at: string };
}
/** n counts shoppers that finished; failed counts shoppers that errored (Flagsmith still saw their exposure). */
export interface ArmCounts { n: number; target: number; harmful: number; right: number; failed?: number }
