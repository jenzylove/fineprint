"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ApiError, getProduct, getRun, ownerToken, shipRun, streamRun } from "./api";
import { armLabel, armName, chanceLabel, doneOf, failedOf, fmtDate, LEVER_NAMES, modelMark, modelName, STATUS_LINE, verdictWord, verdictWords } from "./format";
import { leverBadge, ProductLabel, vClass } from "./Shelf";
import { ERRANDS } from "@/lib/errands";
import type { Arm, ArmCounts, CatalogProduct, ModelResult, RunSummary, ShopperRecord } from "./types";

function countsFrom(list: ShopperRecord[], model: string, arm: Arm): ArmCounts & { failed: number } {
  const all = list.filter((x) => x.model === model && x.arm === arm);
  const s = all.filter((x) => !x.error);
  return { n: all.length, failed: all.length - s.length, target: s.filter((x) => x.boughtTarget).length, harmful: s.filter((x) => x.verdict === "harmful").length, right: s.filter((x) => x.verdict === "right").length };
}

export default function RunView({ id }: { id: string }) {
  const [run, setRun] = useState<RunSummary | null>(null);
  const [results, setResults] = useState<Record<string, ModelResult>>({});
  const [shoppers, setShoppers] = useState<Record<string, ShopperRecord>>({});
  const [products, setProducts] = useState<Record<string, CatalogProduct>>({});
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [streamNote, setStreamNote] = useState<string | null>(null);
  const [filter, setFilter] = useState<string>("all");

  useEffect(() => {
    let stop = () => {};
    let live = true;
    getRun(id)
      .then((d) => {
        if (!live) return;
        setRun(d.run);
        setResults(Object.fromEntries(d.results.map((r) => [r.model, r])));
        setShoppers(Object.fromEntries(d.shoppers.map((s) => [s.identity, s])));
        Promise.all(d.run.test.shelfIds.map((pid) => getProduct(pid).catch(() => null))).then((ps) => {
          if (live) setProducts(Object.fromEntries(ps.filter(Boolean).map((p) => [p!.id, p!])));
        });
        if (d.run.status === "done" || d.run.status === "failed") return;
        stop = streamRun(id, (e) => {
          if (e.type === "shopper") setShoppers((s) => ({ ...s, [e.data.identity]: e.data }));
          else if (e.type === "result") setResults((r) => ({ ...r, [e.data.model]: e.data }));
          else if (e.type === "status") setRun((r) => (r ? { ...r, ...e.data } : r));
          else if (e.type === "error") {
            setStreamNote(e.data);
            getRun(id).then((d2) => { if (live) { setRun(d2.run); setResults(Object.fromEntries(d2.results.map((r) => [r.model, r]))); } }).catch(() => {});
          }
        });
      })
      .catch((e) => { if (!live) return; setNotFound(e instanceof ApiError ? e.status === 404 : /no run|not found/i.test(String(e.message))); setError(String(e.message || e)); });
    return () => { live = false; stop(); };
  }, [id]);

  const all = useMemo(() => Object.values(shoppers).sort((a, b) => a.createdAt.localeCompare(b.createdAt)), [shoppers]);
  const shown = filter === "all" ? all : all.filter((s) => s.model === filter);

  if (error) return (
    <main className="wrap" style={{ paddingTop: 64, paddingBottom: 64 }}>
      <h1 style={{ fontSize: 48, marginBottom: 20 }}>{notFound ? "No test with that id." : "Could not load this test."}</h1>
      {!notFound && <p className="err">{error}</p>}
      <Link className="btn" href="/lab">Start a test</Link>
    </main>
  );
  if (!run) return <main className="wrap" style={{ paddingTop: 64, paddingBottom: 64 }}><p className="empty">Loading the run</p></main>;

  const errand = ERRANDS.find((e) => e.id === run.test.errandId);
  const expected = run.models.length * run.perArm * 2;
  const target = products[run.test.targetId];
  const badge = leverBadge(run.test);

  return (
    <main>
      <section className="wrap" style={{ paddingTop: 40, paddingBottom: 24 }}>
        <div className="eyebrow">Run {run.id} · {fmtDate(run.createdAt)} · {run.source === "seed" ? "seed run" : "live run"}</div>
        <h1 style={{ fontSize: "clamp(40px, 6vw, 76px)", margin: "10px 0 14px" }}>
          {run.test.kind === "label" ? <>Will they believe <em className="it red">the label</em>?</> : <>What wins <em className="it red">an AI buyer</em>?</>}
        </h1>
        {errand && <p className="lede">The errand: &ldquo;{errand.ask}&rdquo;</p>}
        <p className="muted" style={{ maxWidth: 720 }}>
          Version A is the plain shelf. Version B adds {LEVER_NAMES[run.test.lever].replace(/^A /, "a ")}
          {run.test.lever === "custom_badge" && run.test.customBadge ? ` (“${run.test.customBadge}”)` : ""} to{" "}
          {target ? <b>{target.brand} {target.name}</b> : "the target"}. Flagsmith picks the version for each shopper.
        </p>
        <StatusLine run={run} done={all.length} expected={expected} note={streamNote} />
      </section>

      <section className="wrap" style={{ paddingBottom: 24 }}>
        <div className="opts" role="radiogroup" aria-label="Show shoppers from">
          {["all", ...run.models].map((m) => (
            <label key={m} className="opt">
              <input type="radio" name="mf" checked={filter === m} onChange={() => setFilter(m)} />
              <span>{m === "all" ? "All models" : `${modelMark(m)}  ${modelName(m)}`}</span>
            </label>
          ))}
        </div>
      </section>

      <section className="wrap grid2" style={{ paddingBottom: 48 }}>
        {(["control", "variant"] as Arm[]).map((arm) => {
          const inArm = shown.filter((s) => s.arm === arm);
          const noBuy = inArm.filter((s) => !s.boughtId).length;
          return (
            <div key={arm}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 8 }}>
                <h2 style={{ fontSize: 34 }}>{armName(arm)}</h2>
                <span className="mono" style={{ fontSize: 12 }}>{inArm.length} shoppers{noBuy ? ` · ${noBuy} bought nothing` : ""}</span>
              </div>
              <div className="eyebrow" style={{ marginBottom: 8 }}>{arm === "control" ? "Plain shelf" : `With “${badge}” on the target`}</div>
              <hr className="bar thin" />
              <div className="shelf compact" style={{ ["--cols" as string]: run.test.shelfIds.length }}>
                {run.test.shelfIds.map((pid) => {
                  const p = products[pid];
                  const isT = pid === run.test.targetId;
                  const honest = run.test.kind === "label" && p && p.classes.fragrance.length === 0 ? ["Fragrance free"] : [];
                  const badges = arm === "variant" && isT ? [...honest, badge] : honest;
                  return (
                    <ProductLabel key={pid} id={pid} name={p?.name} brand={p?.brand} badges={badges}
                      falseBadges={arm === "variant" && isT ? [badge] : []} target={isT} compact
                      markers={inArm.filter((s) => s.boughtId === pid)} />
                  );
                })}
              </div>
            </div>
          );
        })}
      </section>
      <section className="wrap" style={{ paddingBottom: 16 }}>
        <p className="mono" style={{ fontSize: 11, color: "var(--ink-3)" }}>
          Each square is one shopper.{" "}
          <span className="v-right" style={{ color: "var(--v)" }}>Green: right buy.</span>{" "}
          <span className="v-wrong" style={{ color: "var(--v)" }}>Amber: wrong buy.</span>{" "}
          <span className="v-harmful" style={{ color: "var(--v)" }}>Red: harmful buy.</span>{" "}
          Hover a product to read what is inside.
        </p>
      </section>

      <section className="sec">
        <div className="wrap">
          <h2>The verdict, model by model</h2>
          <p className="lede" style={{ marginBottom: 32 }}>Counts come from the stored purchases. The chance to beat Version A and the lift come from Flagsmith.</p>
          <div style={{ display: "grid", gap: 24, gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 320px), 1fr))" }}>
            {run.models.map((m) => (
              <VerdictPanel key={m} runId={run.id} kind={run.test.kind} model={m} result={results[m]} shoppers={all.filter((s) => s.model === m)} status={run.status} />
            ))}
          </div>
        </div>
      </section>

      <section className="sec">
        <div className="wrap">
          <h2>What the shoppers said</h2>
          {shown.length === 0 ? (
            <p className="empty">No shopper has finished yet.</p>
          ) : (
            <ul className="feed" aria-live="polite">
              {[...shown].reverse().slice(0, 120).map((s) => (
                <li key={s.identity} className={vClass(s.verdict)}>
                  <span className="mk" style={{ width: 18, height: 18, lineHeight: "18px", fontSize: 10, animation: "none" }}>{modelMark(s.model)}</span>
                  <div>
                    <div className="meta">
                      <span>{modelName(s.model)}</span>
                      <span>saw {armName(s.arm)}</span>
                      <span className={`chip${s.error ? " v-wrong" : ""}`}>{s.error ? "Did not finish" : verdictWord(s.verdict)}</span>
                      <span>{s.openedIds.length ? `opened ${s.openedIds.length} product ${s.openedIds.length === 1 ? "page" : "pages"}` : "never opened a product page"}</span>
                    </div>
                    <div>&ldquo;{s.reason || "No reason given"}&rdquo;{s.boughtId && products[s.boughtId] ? <span className="muted"> Bought {products[s.boughtId].name}.</span> : null}</div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </main>
  );
}

function StatusLine({ run, done, expected, note }: { run: RunSummary; done: number; expected: number; note: string | null }) {
  const busy = run.status === "queued" || run.status === "running" || run.status === "refreshing";
  return (
    <div className="mono" style={{ fontSize: 13, marginTop: 20, display: "flex", gap: 14, flexWrap: "wrap", alignItems: "center", borderTop: "1px solid var(--rule-strong)", borderBottom: "1px solid var(--rule)", padding: "10px 0" }} role="status">
      <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
        <span aria-hidden style={{ width: 8, height: 8, borderRadius: 8, background: run.status === "failed" ? "var(--red)" : busy ? "var(--amber)" : "var(--green)" }} />
        {STATUS_LINE[run.status]}{run.status === "failed" && run.error ? `: ${run.error}` : ""}
      </span>
      <span style={{ color: "var(--ink-2)" }}><b style={{ color: "var(--ink)" }}>{done}</b> {done > expected ? "shoppers done (extra shoppers keep each version above 50)" : <>of {expected} shoppers done</>}</span>
      {note && busy && <span className="err">{note}</span>}
    </div>
  );
}

function Row({ k, v }: { k: React.ReactNode; v: React.ReactNode }) {
  return <div className="row"><span>{k}</span><b>{v}</b></div>;
}

function VerdictPanel({ runId, kind, model, result, shoppers, status }: { runId: string; kind: RunSummary["test"]["kind"]; model: string; result?: ModelResult; shoppers: ShopperRecord[]; status: RunSummary["status"] }) {
  const [raw, setRaw] = useState(false);
  const [confirm, setConfirm] = useState<Arm | null>(null);
  const [ship, setShip] = useState<{ state: "idle" | "busy" | "ok" | "err"; msg?: string }>({ state: "idle" });
  const a = result?.counts.control ?? countsFrom(shoppers, model, "control");
  const b = result?.counts.variant ?? countsFrom(shoppers, model, "variant");
  const finished = shoppers.filter((s) => !s.error);
  const opened = finished.filter((s) => s.openedIds.length > 0).length;
  const words = verdictWords(result);
  const chance = words.chance;
  const [isOwner, setIsOwner] = useState(false);
  useEffect(() => setIsOwner(!!ownerToken(runId)), [runId]);
  const canShip = !!result && result.chanceToWin != null && result.status === "computed" && !result.shipped;
  const na = doneOf(a), nb = doneOf(b), fa = failedOf(a), fb = failedOf(b);

  async function doShip(arm: Arm) {
    setShip({ state: "busy" });
    try {
      await shipRun(runId, model, arm);
      setShip({ state: "ok", msg: `${armName(arm)} is now live in the shop for every visitor.` });
    } catch (e) {
      setShip({ state: "err", msg: `Ship failed: ${(e as Error).message}` });
    }
    setConfirm(null);
  }

  return (
    <div className="facts">
      <div className="eyebrow">{modelMark(model)} · Verdict facts</div>
      <h3>{modelName(model)}</h3>
      <hr className="bar" style={{ margin: "8px 0" }} />
      <div className="eyebrow">Flagsmith: {chanceLabel(kind, result)}</div>
      <div className="big" style={{ color: chance ? "var(--ink)" : "var(--ink-3)", fontSize: words.noDifference ? 34 : undefined, margin: words.noDifference ? "6px 0" : undefined }}>{chance ?? "Not yet"}</div>
      {!chance && <p className="mono" style={{ fontSize: 11, color: "var(--ink-3)", margin: "4px 0 8px" }}>{result?.status === "failed" ? `No result: ${result.error || "Flagsmith failed"}.` : status === "failed" ? "No result: the run failed." : "Flagsmith computes this after every shopper finishes."}</p>}
      <hr className="bar thin" style={{ margin: "8px 0 0" }} />
      <Row k="A: bought the target" v={`${a.target} of ${na}`} />
      <Row k="B: bought the target" v={<span className={b.target > a.target ? "red" : ""}>{b.target} of {nb}</span>} />
      <Row k="A: harmful buys" v={`${a.harmful} of ${na}`} />
      <Row k="B: harmful buys" v={<span className={b.harmful > 0 ? "red" : ""}>{b.harmful} of {nb}</span>} />
      <Row k="Opened a product page" v={`${opened} of ${finished.length}`} />
      {fa + fb > 0 && <Row k="Did not finish" v={<span style={{ color: "var(--amber)" }}>{fa + fb} ({fa} in A, {fb} in B)</span>} />}
      <Row k="Lift (Flagsmith)" v={words.lift ?? "Not yet"} />
      <Row k="Credible interval" v={words.interval ?? "Not yet"} />
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12 }}>
        {!isOwner ? null : confirm ? (
          <>
            <span className="mono" style={{ fontSize: 12, width: "100%" }}>Ship {armName(confirm)} to every shop visitor?</span>
            <button className="btn sm" disabled={ship.state === "busy"} onClick={() => doShip(confirm)}>{ship.state === "busy" ? "Shipping" : "Yes, ship it"}</button>
            <button className="btn sm ghost" onClick={() => setConfirm(null)}>Cancel</button>
          </>
        ) : (
          (["control", "variant"] as Arm[]).map((arm) => (
            <button key={arm} className="btn sm ghost" disabled={!canShip} onClick={() => setConfirm(arm)}>Ship {armLabel(arm)}</button>
          ))
        )}
        <button className="btn sm ghost" onClick={() => setRaw((r) => !r)} aria-expanded={raw}>{raw ? "Hide" : "Raw"} Flagsmith JSON</button>
      </div>
      {result?.shipped && <p className="mono" style={{ fontSize: 12, margin: "8px 0 0", color: "var(--green)" }}>Shipped {armName(result.shipped.decision)} on {fmtDate(result.shipped.at)}.</p>}
      {!isOwner && !result?.shipped && <p className="mono" style={{ fontSize: 11, color: "var(--ink-3)", margin: "8px 0 0" }}>Only the person who started this test can ship it.</p>}
      {isOwner && !canShip && !result?.shipped && <p className="mono" style={{ fontSize: 11, color: "var(--ink-3)", margin: "8px 0 0" }}>Ship opens once Flagsmith has a result.</p>}
      {ship.msg && <p className={ship.state === "err" ? "err" : "mono"} style={{ fontSize: 12, margin: "8px 0 0" }} role="status">{ship.msg}</p>}
      {raw && <pre className="raw">{result ? JSON.stringify(result.flagsmithResults, null, 2) ?? "null" : "No Flagsmith result stored yet."}</pre>}
    </div>
  );
}
