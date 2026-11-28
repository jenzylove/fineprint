import { NextRequest, NextResponse } from "next/server";
import { allow, clientIp, visitorFromCookie } from "@/server/guard";
import { liveBuy, liveVisitor } from "@/server/live";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const id = visitorFromCookie(req.cookies.get("fp_vid")?.value);
  if (!id) return NextResponse.json({ error: "Please open the shop first." }, { status: 400 });
  if (!allow(`buy:${clientIp(req)}`, 20, 60 * 60 * 1000))
    return NextResponse.json({ error: "Too many purchases from your address. Please try again in an hour." }, { status: 429 });
  const b = await req.json().catch(() => null);
  if (!b || typeof b.id !== "string") return NextResponse.json({ error: "body must be { id, reason }" }, { status: 400 });
  try {
    const r = await liveBuy(liveVisitor(id, "human"), b.id, String(b.reason ?? ""));
    return "error" in r ? NextResponse.json(r, { status: 409 }) : NextResponse.json(r);
  } catch {
    return NextResponse.json({ error: "Flagsmith was briefly unreachable. Please try again." }, { status: 502 });
  }
}
