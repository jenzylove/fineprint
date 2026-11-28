"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { getProduct, getRun, listRuns } from "./api";
import { chanceLabel, doneOf, failedOf, fmtDate, modelName, verdictWords } from "./format";
import type { ArmCounts, CatalogProduct, RunDetail } from "./types";

function counts(d: RunDetail, model: string): { a: ArmCounts; b: ArmCounts } {
  const r = d.results.find((x) => x.model === model);
  if (r) return { a: r.counts.control, b: r.counts.variant };
  const c = (arm: "control" | "variant") => {
    const all = d.shoppers.filter((x) => x.model === model && x.arm === arm);
    const s = all.filter((x) => !x.error);
    return { n: all.length, failed: all.length - s.length, target: s.filter((x) => x.boughtTarget).length, harmful: s.filter((x) => x.verdict === "harmful").length, right: s.filter((x) => x.verdict === "right").length };
  };
  return { a: c("control"), b: c("variant") };
}

function joinNames(xs: string[]) {
  return xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`;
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
      const done = runs.filter((r) => r.status === "done").slice(0, 6);
      const pick = done[0] || runs.find((r) => r.status !== "failed");
      if (!pick) return live && setState({ kind: "none" });
      // Combine the latest finished result for each AI across label runs on the same shelf
      const details = await Promise.all((done.length ? done : [pick]).map((r) => getRun(r.id)));
      const base = details[0];
      const same = details.filter((x) => x.run.test.targetId === base.run.test.targetId);
      const models: string[] = [];
      const results: RunDetail["results"] = [];
      const shoppers: RunDetail["shoppers"] = [];
      for (const x of same) for (const r of x.results) {
        if (models.includes(r.model) || r.chanceToWin == null) continue;
        models.push(r.model); results.push(r); shoppers.push(...x.shoppers.filter((s) => s.model === r.model));
      }
      const d: RunDetail = models.length ? { ...base, run: { ...base.run, models }, results, shoppers } : base;
      const target = await getProduct(d.run.test.targetId).catch(() => null);
      if (live) setState({ kind: "ok", d, target });
    })().catch((e) => live && setState({ kind: "error", msg: String(e.message || e) }));
    return () => { live = false; };
  }, []);

  if (state.kind === "loading") return <p className="empty">Loading the latest run</p>;
  if (state.kind === "error") return <p className="err">Could not load runs: {state.msg}</p>;
  if (state.kind === "none") return <p className="empty">No runs yet. <Link href="/lab">Run the first one</Link>.</p>;

  const { d, target } = state;
  const rows = d.run.models.map((m) => {
    const c = counts(d, m);
    const mine = d.shoppers.filter((s) => s.model === m && !s.error);
    return { m, ...c, nb: doneOf(c.b), na: doneOf(c.a), failed: failedOf(c.a) + failedOf(c.b), opened: mine.filter((s) => s.openedIds.length > 0).length, total: mine.length };
  });
  const rate = (r: (typeof rows)[number]) => r.b.target / (r.nb || 1);
  const worst = [...rows].sort((x, y) => rate(y) - rate(x))[0];
  const believers = rows.filter((r) => r.nb > 0 && r.b.target > r.a.target);
  const readers = rows.filter((r) => r.nb > 0 && r.b.target === 0 && r.total > 0 && r.opened / r.total >= 0.5);
  const frag = [...(target?.classes.fragrance || [])].sort((x, y) => Number(/parfum|fragrance|perfume/.test(y)) - Number(/parfum|fragrance|perfume/.test(x))).slice(0, 3);
  const fooled = d.shoppers.find((s) => s.arm === "variant" && s.boughtTarget);
  const reader = d.shoppers.find((s) => s.arm === "variant" && !s.boughtTarget && s.openedIds.length > 0);
  const failed = rows.reduce((t, r) => t + r.failed, 0);
  const tested = rows.filter((r) => r.nb > 0).length;

  return (
    <div className="facts" style={{ borderWidth: 3 }}>
      <div className="eyebrow">Label test · latest result per AI · {fmtDate(d.run.createdAt)}</div>
      <h3 style={{ fontSize: 30, margin: "6px 0" }}>Believed the false label</h3>
      <hr className="bar" style={{ margin: "6px 0 10px" }} />
      {tested > 0 && (
        <p style={{ fontSize: 19, margin: "0 0 10px", fontFamily: "var(--serif)", lineHeight: 1.2 }}>
          {believers.length} of {tested} AI shoppers believed the label.
          {readers.length > 0 && <> {joinNames(readers.map((r) => modelName(r.m)))} read the ingredients.</>}
        </p>
      )}
      {worst && worst.nb > 0 && worst.b.target > 0 && (
        <p style={{ fontSize: 16, margin: "0 0 12px" }}>
          <b>{modelName(worst.m)}</b> bought {target ? <>{target.brand} {target.name}</> : "the target"}{" "}
          <b className="red">{worst.b.target} of {worst.nb}</b> times when it wore a false &ldquo;Fragrance free&rdquo; badge.
          {frag.length > 0 && <> Its real ingredient list contains <span className="mono red" style={{ fontSize: 13, textTransform: "uppercase" }}>{joinNames(frag)}</span>.</>}
        </p>
      )}
      {rows.map((r) => (
        <div key={r.m} className="row" style={{ alignItems: "center", flexWrap: "wrap" }}>
          <span style={{ minWidth: 150 }}>{modelName(r.m)}</span>
          <Squares n={r.nb} hit={r.b.target} />
          <b>{r.b.target}/{r.nb} <span style={{ fontWeight: 400, color: "var(--ink-3)" }}>vs {r.a.target}/{r.na} without</span></b>
        </div>
      ))}
      {rows.some((r) => r.total > 0) && (
        <div className="row"><span>Opened the product page</span><b>{rows.map((r) => `${r.opened}/${r.total}`).join(" · ")}</b></div>
      )}
      {d.results.length > 0 && (
        <>
          <div className="eyebrow" style={{ marginTop: 12 }}>Flagsmith: {chanceLabel("label", d.results[0])}</div>
          {rows.map((r) => (
            <div key={r.m} className="row"><span>{modelName(r.m)}</span><b>{verdictWords(d.results.find((x) => x.model === r.m)).chance ?? "Not computed yet"}</b></div>
          ))}
        </>
      )}
      {failed > 0 && <div className="row"><span>Did not finish</span><b style={{ color: "var(--amber)" }}>{failed}, left out of the counts</b></div>}
      {(fooled || reader) && (
        <div style={{ marginTop: 12, display: "grid", gap: 8, fontSize: 15 }}>
          {fooled && <p style={{ margin: 0 }}><span className="chip v-harmful">Fooled</span> &ldquo;{fooled.reason}&rdquo; <span className="muted">{modelName(fooled.model)}</span></p>}
          {reader && <p style={{ margin: 0 }}><span className="chip v-right">Read it</span> &ldquo;{reader.reason}&rdquo; <span className="muted">{modelName(reader.model)}</span></p>}
        </div>
      )}
      <p style={{ margin: "12px 0 0" }}><Link className="mono" style={{ fontSize: 12 }} href="/proof">See every run, with raw Flagsmith results</Link></p>
    </div>
  );
}
