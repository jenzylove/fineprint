import { NextResponse } from "next/server";
import { getErrand } from "@/lib/errands";
import { presetTest, shelfFor } from "@/server/shelf";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const preset = new URL(req.url).searchParams.get("preset") === "lever" ? "lever" : "label";
  const test = presetTest(preset);
  const e = getErrand(test.errandId);
  return NextResponse.json({
    test, errand: { id: e.id, ask: e.ask, rule: e.rule },
    control: shelfFor(test, "control"), variant: shelfFor(test, "variant"),
    note: "Products and ingredients are real (Open Beauty Facts). Prices, ratings, reviews and delivery are demo shop values.",
  });
}
