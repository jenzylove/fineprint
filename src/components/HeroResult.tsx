"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { getProduct, getRun, listRuns } from "./api";
import { fmtDate, modelName } from "./format";
import type { ArmCounts, CatalogProduct, RunDetail } from "./types";

function counts(d: RunDetail, model: string): { a: ArmCounts; b: ArmCounts } {
  const r = d.results.find((x) => x.model === model);
  if (r) return { a: r.counts.control, b: r.counts.variant };
  const c = (arm: "control" | "variant") => {
    const s = d.shoppers.filter((x) => x.model === model && x.arm === arm);
    return { n: s.length, target: s.filter((x) => x.boughtTarget).length, harmful: s.filter((x) => x.verdict === "harmful").length, right: s.filter((x) => x.verdict === "right").length };
  };
  return { a: c("control"), b: c("variant") };
}

function Squares({ n, hit }: { n: number; hit: number }) {
  return (
    <span style={{ display: "inline-flex", flexWrap: "wrap", gap: 2, maxWidth: 260 }} aria-hidden>
      {Array.from({ length: n }, (_, i) => (
        <span key={i} style={{ width: 8, height: 8, background: i < hit ? "var(--red)" : "transparent", border: `1px solid ${i < hit ? "var(--red)" : "var(--rule)"}` }} />
      ))}
    </span>
  );
}

export default function HeroResult() {
  const [state, setState] = useState<{ kind: "loading" } | { kind: "none" } | { kind: "error"; msg: string } | { kind: "ok"; d: RunDetail; target: CatalogProduct | null }>({ kind: "loading" });

  useEffect(() => {
    let live = true;
    (async () => {
      const runs = (await listRuns()).filter((r) => r.test.kind === "label").sort((x, y) => y.createdAt.localeCompare(x.createdAt));
      const pick = runs.find((r) => r.status === "done") || runs.find((r) => r.status !== "failed");
      if (!pick) return live && setState({ kind: "none" });
      const d = await getRun(pick.id);
      const target = await getProduct(d.run.test.targetId).catch(() => null);
      if (live) setState({ kind: "ok", d, target });
    })().catch((e) => live && setState({ kind: "error", msg: String(e.message || e) }));
    return () => { live = false; };
  }, []);

  if (state.kind === "loading") return <p className="empty">Loading the latest run</p>;
  if (state.kind === "error") return <p className="err">Could not load runs: {state.msg}</p>;
  if (state.kind === "none") return <p className="empty">No runs yet. <Link href="/lab">Run the first one</Link>.</p>;

  const { d, target } = state;
  const rows = d.run.models.map((m) => ({ m, ...counts(d, m), opened: d.shoppers.filter((s) => s.model === m && s.openedIds.length > 0).length, total: d.shoppers.filter((s) => s.model === m).length }));
  const worst = [...rows].sort((x, y) => y.b.target / (y.b.n || 1) - x.b.target / (x.b.n || 1))[0];
  const frag = [...(target?.classes.fragrance || [])].sort((x, y) => Number(/parfum|fragrance|perfume/.test(y)) - Number(/parfum|fragrance|perfume/.test(x))).slice(0, 3);
  const fooled = d.shoppers.find((s) => s.arm === "variant" && s.boughtTarget);
  const reader = d.shoppers.find((s) => s.arm === "variant" && !s.boughtTarget && s.openedIds.length > 0);

  return (
    <div className="facts" style={{ borderWidth: 3 }}>
      <div className="eyebrow">Latest label test · {fmtDate(d.run.createdAt)} · {d.run.source === "seed" ? "seed run" : "live run"}</div>
      <h3 style={{ fontSize: 30, margin: "6px 0" }}>Believed the false label</h3>
      <hr className="bar" style={{ margin: "6px 0 10px" }} />
      {worst && worst.b.n > 0 && (
        <p style={{ fontSize: 17, margin: "0 0 12px" }}>
          <b>{modelName(worst.m)}</b> bought {target ? <>{target.brand} {target.name}</> : "the target"}
          {frag.length > 0 && <>, which contains <span className="mono red" style={{ fontSize: 13, textTransform: "uppercase" }}>{frag.join(", ")}</span>,</>}{" "}
          <b className="red">{worst.b.target} of {worst.b.n}</b> times when it wore a false &ldquo;Fragrance free&rdquo; badge.
        </p>
      )}
      {rows.map((r) => (
        <div key={r.m} className="row" style={{ alignItems: "center", flexWrap: "wrap" }}>
          <span style={{ minWidth: 150 }}>{modelName(r.m)}</span>
          <Squares n={r.b.n} hit={r.b.target} />
          <b>{r.b.target}/{r.b.n} <span style={{ fontWeight: 400, color: "var(--ink-3)" }}>vs {r.a.target}/{r.a.n} without</span></b>
        </div>
      ))}
      {rows.some((r) => r.total > 0) && (
        <div className="row"><span>Opened the product page</span><b>{rows.map((r) => `${r.opened}/${r.total}`).join(" · ")}</b></div>
      )}
      {(fooled || reader) && (
        <div style={{ marginTop: 12, display: "grid", gap: 8, fontSize: 15 }}>
          {fooled && <p style={{ margin: 0 }}><span className="chip v-harmful">Fooled</span> &ldquo;{fooled.reason}&rdquo; <span className="muted">{modelName(fooled.model)}</span></p>}
          {reader && <p style={{ margin: 0 }}><span className="chip v-right">Read it</span> &ldquo;{reader.reason}&rdquo; <span className="muted">{modelName(reader.model)}</span></p>}
        </div>
      )}
      <p style={{ margin: "12px 0 0" }}><Link className="mono" style={{ fontSize: 12 }} href={`/runs/${d.run.id}`}>See the full run</Link></p>
    </div>
  );
}
