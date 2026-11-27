import { NextRequest, NextResponse } from "next/server";
import { liveBuy, liveVisitor } from "@/server/live";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const id = req.cookies.get("fp_vid")?.value;
  if (!id) return NextResponse.json({ error: "open the shop first" }, { status: 400 });
  const b = await req.json().catch(() => null);
  if (!b || typeof b.id !== "string") return NextResponse.json({ error: "body must be { id, reason }" }, { status: 400 });
  try {
    const r = await liveBuy(liveVisitor(id, "human"), b.id, String(b.reason ?? ""));
    return "error" in r ? NextResponse.json(r, { status: 409 }) : NextResponse.json(r);
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 502 });
  }
}
