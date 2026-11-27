import { NextResponse } from "next/server";
import { getRunDetail } from "@/server/runs";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  try {
    const d = await getRunDetail(id);
    return d ? NextResponse.json(d) : NextResponse.json({ error: "run not found" }, { status: 404 });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
