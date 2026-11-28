import { NextResponse } from "next/server";
import { z } from "zod";
import { ship } from "@/server/runs";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const Body = z.object({ model: z.string(), decision: z.enum(["control", "variant"]) });

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const b = Body.safeParse(await req.json().catch(() => null));
  if (!b.success) return NextResponse.json({ error: "body must be { model, decision: control | variant }" }, { status: 400 });
  try {
    return NextResponse.json(await ship(id, b.data.model, b.data.decision, req.headers.get("x-owner-token")));
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: e.status ?? 500 });
  }
}
