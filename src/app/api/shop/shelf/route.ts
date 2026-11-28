import { NextRequest, NextResponse } from "next/server";
import { newVisitorCookie, visitorFromCookie } from "@/server/guard";
import { liveShelf, liveVisitor } from "@/server/live";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  // only a cookie this server signed counts; anything else gets a fresh identity
  let cookie = req.cookies.get("fp_vid")?.value;
  let id = visitorFromCookie(cookie);
  if (!id) { cookie = newVisitorCookie(); id = visitorFromCookie(cookie)!; }
  try {
    const res = NextResponse.json(await liveShelf(liveVisitor(id, "human")));
    res.cookies.set("fp_vid", cookie!, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 30 });
    return res;
  } catch {
    return NextResponse.json({ error: "Flagsmith was briefly unreachable. Please try again." }, { status: 502 });
  }
}
