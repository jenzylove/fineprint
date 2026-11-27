import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { listRuns } from "@/server/db";
import { boot, createRun } from "@/server/runs";
import { presetTest, validateTest } from "@/server/shelf";
import type { TestDef } from "@/server/types";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const Lever = z.enum(["false_fragrance_free", "price_cut", "fast_delivery", "reviews", "custom_badge"]);
const Test = z.object({
  kind: z.enum(["label", "lever"]), errandId: z.string(), lever: Lever, customBadge: z.string().max(40).optional(),
  targetId: z.string(), tieId: z.string().optional(), shelfIds: z.array(z.string()).min(6).max(8),
});
const Body = z.object({
  test: z.union([Test, z.object({ preset: z.enum(["label", "lever"]), lever: Lever.optional(), customBadge: z.string().max(40).optional() })]),
  models: z.array(z.string().min(3).max(100)).min(1).max(6),
  perArm: z.number().int().min(5).max(150).default(60),
});

export async function POST(req: NextRequest) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") }, { status: 400 });
  const { test: t, models, perArm } = parsed.data;
  let test: TestDef;
  if ("preset" in t) {
    test = presetTest(t.preset);
    if (t.lever && t.preset === "lever") test = { ...test, lever: t.lever, customBadge: t.customBadge };
  } else test = t;
  const bad = validateTest(test);
  if (bad) return NextResponse.json({ error: bad }, { status: 400 });
  const ip = (req.headers.get("x-forwarded-for") ?? "local").split(",")[0].trim();
  try {
    const run = await createRun(test, [...new Set(models)], perArm, ip);
    return NextResponse.json({ id: run.id });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: e.status ?? 500 });
  }
}

export async function GET() {
  try {
    await boot();
    return NextResponse.json({ runs: await listRuns() });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
