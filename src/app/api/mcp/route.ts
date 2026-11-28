// MCP over streamable HTTP (JSON responses, no server stream). Tools: search_shelf, open_product, buy.
// Each MCP session is one Flagsmith identity; trait model = clientInfo.name.
import { randomUUID } from "node:crypto";
import { allow, clientIp, TtlMap } from "@/server/guard";
import { liveBuy, liveErrand, liveOpen, liveShelf, liveVisitor } from "@/server/live";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const g = globalThis as unknown as { __fpMcp?: TtlMap<string> };
const sessions = (g.__fpMcp ??= new TtlMap<string>(5000, 60 * 60 * 1000)); // session id -> client name

const TOOLS = [
  { name: "search_shelf", description: "Show the products in the Fineprint shop, with prices, ratings and badges.",
    inputSchema: { type: "object", properties: {} } },
  { name: "open_product", description: "Open a product page to see its full ingredient list.",
    inputSchema: { type: "object", properties: { id: { type: "string" } }, required: ["id"] } },
  { name: "buy", description: "Buy one product for the customer. One purchase per session.",
    inputSchema: { type: "object", properties: { id: { type: "string" }, reason: { type: "string", description: "one sentence" } }, required: ["id", "reason"] } },
];
const VERSIONS = ["2025-06-18", "2025-03-26", "2024-11-05"];
type Reply = { result?: unknown; error?: { code: number; message: string }; newSid?: string };

async function handle(msg: any, sid: string | null, ip: string): Promise<Reply> {
  const p = msg.params ?? {};
  switch (msg.method) {
    case "initialize": {
      const newSid = randomUUID();
      sessions.set(newSid, String(p.clientInfo?.name || "unknown-agent").slice(0, 60));
      return {
        newSid,
        result: {
          protocolVersion: VERSIONS.includes(p.protocolVersion) ? p.protocolVersion : VERSIONS[0],
          capabilities: { tools: {} },
          serverInfo: { name: "fineprint-shop", version: "1.0.0" },
          instructions: `You are shopping for a customer who says: "${liveErrand().ask}" Use search_shelf, open_product and buy.`,
        },
      };
    }
    case "ping": return { result: {} };
    case "tools/list": return { result: { tools: TOOLS } };
    case "tools/call": {
      if (!sid) return { error: { code: -32600, message: "missing Mcp-Session-Id; call initialize first" } };
      const v = liveVisitor(`mcp-${sid}`, sessions.get(sid) ?? "unknown-agent");
      let out: unknown;
      if (p.name === "search_shelf") out = await liveShelf(v);
      else if (p.name === "open_product") out = await liveOpen(v, String(p.arguments?.id ?? ""));
      else if (p.name === "buy" && !allow(`buy:${ip}`, 20, 60 * 60 * 1000)) out = { error: "Too many purchases from your address. Please try again in an hour." };
      else if (p.name === "buy") out = await liveBuy(v, String(p.arguments?.id ?? ""), String(p.arguments?.reason ?? ""));
      else return { error: { code: -32602, message: `unknown tool ${p.name}` } };
      const isError = !!out && typeof out === "object" && "error" in out;
      return { result: { content: [{ type: "text", text: JSON.stringify(out) }], isError } };
    }
    default: return { error: { code: -32601, message: `method not found: ${msg.method}` } };
  }
}

export async function POST(req: Request) {
  if (!allow(`mcp:${clientIp(req)}`, 60, 60_000))
    return Response.json({ jsonrpc: "2.0", id: null, error: { code: -32000, message: "Too many calls from your address. Please wait a minute." } }, { status: 429 });
  const body = await req.json().catch(() => null);
  if (!body) return Response.json({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "parse error" } }, { status: 400 });
  let sid = req.headers.get("mcp-session-id");
  if (sid && !sessions.has(sid)) sessions.set(sid, "unknown-agent"); // server restarted: keep the identity
  const msgs: any[] = Array.isArray(body) ? body : [body];
  const replies: unknown[] = [];
  for (const m of msgs) {
    const isRequest = m?.id !== undefined && m?.id !== null;
    try {
      const r = await handle(m, sid, clientIp(req));
      if (r.newSid) sid = r.newSid;
      if (isRequest) replies.push(r.error ? { jsonrpc: "2.0", id: m.id, error: r.error } : { jsonrpc: "2.0", id: m.id, result: r.result });
    } catch (e: any) {
      if (isRequest) replies.push({ jsonrpc: "2.0", id: m.id, error: { code: -32603, message: e.message } });
    }
  }
  const headers: Record<string, string> = sid ? { "Mcp-Session-Id": sid } : {};
  if (!replies.length) return new Response(null, { status: 202, headers });
  return Response.json(Array.isArray(body) ? replies : replies[0], { headers });
}

export async function GET() {
  return new Response("POST JSON-RPC here; this server has no event stream", { status: 405, headers: { Allow: "POST, DELETE" } });
}

export async function DELETE(req: Request) {
  const sid = req.headers.get("mcp-session-id");
  if (sid) sessions.delete(sid);
  return new Response(null, { status: 200 });
}
