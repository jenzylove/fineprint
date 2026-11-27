import { NextRequest, NextResponse } from "next/server";
import { liveShelf, liveVisitor, newHumanId } from "@/server/live";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const id = req.cookies.get("fp_vid")?.value || newHumanId();
  try {
    const res = NextResponse.json(await liveShelf(liveVisitor(id, "human")));
    res.cookies.set("fp_vid", id, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 30 });
    return res;
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 502 });
  }
}
