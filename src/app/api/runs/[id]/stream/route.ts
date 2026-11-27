import { bus, getRunDetail } from "@/server/runs";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// Server Sent Events: replays stored state, then streams `shopper`, `status`, `result` live.
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const d = await getRunDetail(id);
  if (!d) return new Response("run not found", { status: 404 });
  const enc = new TextEncoder();
  let cleanup = () => {};
  const stream = new ReadableStream({
    start(c) {
      const send = (type: string, data: unknown) => { try { c.enqueue(enc.encode(`event: ${type}\ndata: ${JSON.stringify(data)}\n\n`)); } catch { cleanup(); } };
      send("status", d.run);
      for (const s of d.shoppers) send("shopper", s);
      for (const r of d.results) send("result", r);
      const on = (e: { type: string; data: unknown }) => send(e.type, e.data);
      bus.on(`run:${id}`, on);
      const ping = setInterval(() => { try { c.enqueue(enc.encode(": ping\n\n")); } catch { cleanup(); } }, 15000);
      cleanup = () => { bus.off(`run:${id}`, on); clearInterval(ping); };
      req.signal.addEventListener("abort", () => { cleanup(); try { c.close(); } catch {} });
    },
    cancel() { cleanup(); },
  });
  return new Response(stream, { headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache, no-transform", Connection: "keep-alive" } });
}
