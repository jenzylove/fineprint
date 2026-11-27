import { NextResponse } from "next/server";
import { getProduct } from "@/server/shelf";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const p = getProduct((await ctx.params).id);
  return p ? NextResponse.json(p) : NextResponse.json({ error: "product not found" }, { status: 404 });
}
