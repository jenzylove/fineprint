"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ApiError, getProduct, getRun, ownerToken, shipRun, streamRun } from "./api";
import { modelName, armLabel, armName, chanceLabel, doneOf, failedOf, fmtDate, LEVER_NAMES, STATUS_LINE, verdictWord, verdictWords } from "./format";
import ModelTag from "./ModelTag";
import { leverBadge, Listing, vClass } from "./Shelf";
import { ERRANDS } from "@/lib/errands";
import type { Arm, ArmCounts, CatalogProduct, ModelResult, RunSummary, ShopperRecord } from "./types";

function countsFrom(list: ShopperRecord[], model: string, arm: Arm): ArmCounts & { failed: number } {
  const all = list.filter((x) => x.model === model && x.arm === arm);
  const s = all.filter((x) => !x.error);
  return { n: all.length, failed: all.length - s.length, target: s.filter((x) => x.boughtTarget).length, harmful: s.filter((x) => x.verdict === "harmful").length, right: s.filter((x) => x.verdict === "right").length };
}


/** Runs where one model's numbers were replaced by a clean rerun (see docs/RECONCILE.md). */
const SUPERSEDED: Record<string, { model: string; by: string }> = {
  debe3a5c: { model: "openai/gpt-5.4-mini", by: "51553839" },
};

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
    <main className="wrap page-h" style={{ minHeight: "60vh" }}>
      <h1 className="h-page loud" style={{ marginBottom: 20 }}>{notFound ? "No test with that id." : "Could not load this test."}</h1>
      {!notFound && <p className="err" style={{ marginBottom: 20 }}>{error}</p>}
      <Link className="btn" href="/lab">Start a test</Link>
    </main>
  );
  if (!run) return <main className="wrap" style={{ minHeight: "100vh" }}><p className="empty">Loading the run</p></main>;

  const errand = ERRANDS.find((e) => e.id === run.test.errandId);
  const expected = run.models.length * run.perArm * 2;
  const target = products[run.test.targetId];
  const badge = leverBadge(run.test);
  const isLabel = run.test.kind === "label";

  return (
    <main>
      <section className="wrap page-h">
        <span className="eyebrow">{fmtDate(run.createdAt)} · {run.source === "seed" ? "seed run" : "live run"} · demo skincare shop</span>
        <h1 className="h-page loud">{isLabel ? <>Will they believe the badge<span className="hot">?</span></> : <>What wins an AI buyer<span className="hot">?</span></>}</h1>
        {errand && <p className="lede" style={{ maxWidth: 760 }}>Every shopper got this errand: <b>&ldquo;{errand.ask}&rdquo;</b></p>}
        <p className="fine" style={{ maxWidth: 760, marginTop: 14 }}>
          Version A is the plain shelf. Version B adds {LEVER_NAMES[run.test.lever].replace(/^A /, "a ").replace(/^Y/, "y").replace(/^T/, "t")}
          {run.test.lever === "custom_badge" && run.test.customBadge ? ` (“${run.test.customBadge}”)` : ""} to{" "}
          {target ? <b>{target.brand} {target.name}</b> : "the target"}. Flagsmith picks the version for each shopper.
        </p>
        <StatusLine run={run} done={all.length} expected={expected} note={streamNote} />
        {SUPERSEDED[run.id] && (
          <p className="inshort" style={{ marginTop: 22 }}>
            <span><b>Note:</b> in this run {modelName(SUPERSEDED[run.id].model)} hit the OpenRouter rate limit, and its A/B split failed the sample ratio check (49 vs 84). Its numbers here are not used anywhere. The clean rerun is <Link href={`/runs/${SUPERSEDED[run.id].by}`}>run {SUPERSEDED[run.id].by}</Link>.</span>
          </p>
        )}
        {all.length > 0 && (
          <div className="inshort">
            <span className="eyebrow">In short</span>
            {run.models.filter((m) => SUPERSEDED[run.id]?.model !== m).map((m) => {
              const ok = all.filter((x) => x.model === m && !x.error);
              const a = ok.filter((x) => x.arm === "control"), b = ok.filter((x) => x.arm === "variant");
              const ta = a.filter((x) => x.boughtTarget).length, tb = b.filter((x) => x.boughtTarget).length;
              const what = target ? `the ${target.brand} ${target.name}` : "the changed product";
              const moved = Math.abs(tb / Math.max(b.length, 1) - ta / Math.max(a.length, 1)) >= 0.15;
              return (
                <p key={m}><b>{modelName(m)}</b> bought {what} <b>{tb} of {b.length}</b> times in Version B, and <b>{ta} of {a.length}</b> in Version A.{" "}
                  {a.length + b.length < 10 ? "" : moved ? (tb > ta ? (isLabel ? "The fake badge fooled it." : "The change moved it.") : "The change pushed it away.") : "The change made no real difference."}</p>
              );
            })}
          </div>
        )}
      </section>

      <section className="wrap" style={{ paddingBottom: 8 }}>
        <div className="seg" role="radiogroup" aria-label="Show shoppers from">
          {["all", ...run.models].map((m) => (
            <label key={m} className="opt">
              <input type="radio" name="mf" checked={filter === m} onChange={() => setFilter(m)} />
              <span>{m === "all" ? <span className="tag">All models</span> : <ModelTag model={m} />}</span>
            </label>
          ))}
        </div>
      </section>

      <section className="wrap" style={{ paddingBottom: 12 }}>
        <div className="arms">
          {(["control", "variant"] as Arm[]).map((arm) => {
            const inArm = shown.filter((s) => s.arm === arm);
            const noBuy = inArm.filter((s) => !s.boughtId && !s.error).length;
            return (
              <div key={arm} className={`arm ${arm === "variant" ? "b" : "a"}`}>
                <div className="arm-h">
                  <div>
                    <span className="eyebrow">{arm === "control" ? "Plain shelf" : `With “${badge}” on one product`}</span>
                    <h2 className="loud">Version <em>{armLabel(arm)}</em></h2>
                  </div>
                  <span className="eyebrow" style={{ textAlign: "right" }}>{inArm.length} shoppers{noBuy ? ` · ${noBuy} bought nothing` : ""}</span>
                </div>
                <div className="shelf">
                  {run.test.shelfIds.map((pid) => {
                    const p = products[pid];
                    const isT = pid === run.test.targetId;
                    const honest = isLabel && p && p.classes.fragrance.length === 0 ? ["Fragrance free"] : [];
                    const badges = arm === "variant" && isT ? [...honest, badge] : honest;
                    return (
                      <Listing key={pid} id={pid} name={p?.name} brand={p?.brand} badges={badges}
                        falseBadges={arm === "variant" && isT && isLabel ? [badge] : []}
                        changedBadges={arm === "variant" && isT && !isLabel ? [badge] : []}
                        target={isT} targetNote={arm === "variant" ? "changed in B" : "the one B changes"}
                        markers={inArm.filter((s) => s.boughtId === pid)} />
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
        <p className="key" style={{ marginTop: 14, alignItems: "center" }}>
          <span>One bar is one AI shopper, placed on what it bought.</span>
          <span><i className="read" />Right buy</span>
          <span><i className="wrong" />Wrong buy</span>
          <span><i className="fooled" />Harmful buy</span>
        </p>
      </section>

      <section className="band alt" style={{ marginTop: 56 }}>
        <div className="wrap">
          <div className="band-h">
            <h2 className="h-sec loud">The verdict, model by model<span className="hot">.</span></h2>
            <p className="lede">Counts come from the stored purchases. How sure, the lift and the interval come from Flagsmith.</p>
          </div>
          <div className="verdicts">
            {run.models.map((m) => (
              <VerdictPanel key={m} runId={run.id} kind={run.test.kind} model={m} result={results[m]} shoppers={all.filter((s) => s.model === m)} status={run.status} />
            ))}
          </div>
        </div>
      </section>

      <section className="band">
        <div className="wrap">
          <div className="band-h"><h2 className="h-sec loud">What the shoppers said<span className="hot">.</span></h2><p className="lede">The reason each AI wrote down when it bought, word for word.</p></div>
          {shown.length === 0 ? (
            <p className="empty">No shopper has finished yet.</p>
          ) : (
            <ul className="feed" aria-live="polite">
              {[...shown].reverse().slice(0, 120).map((s) => (
                <li key={s.identity} className={s.error ? "v-wrong" : vClass(s.verdict)}>
                  <i aria-hidden />
                  <div>
                    <ModelTag model={s.model} />
                    <div className="chip" style={{ marginTop: 6 }}>{s.error ? "Did not finish" : verdictWord(s.verdict)}</div>
                  </div>
                  <div>
                    <div className="said">&ldquo;{s.reason || "No reason given"}&rdquo;</div>
                    <div className="fine meta">
                      Saw {armName(s.arm)} · {s.openedIds.length ? `opened ${s.openedIds.length} product ${s.openedIds.length === 1 ? "page" : "pages"}` : "never opened a product page"}
                      {s.boughtId && products[s.boughtId] ? ` · bought ${products[s.boughtId].brand} ${products[s.boughtId].name}` : ""}
                    </div>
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
    <div className="status" role="status">
      <span className={`led${run.status === "failed" ? " bad" : busy ? " busy" : ""}`} aria-hidden />
      <span>{STATUS_LINE[run.status]}{run.status === "failed" && run.error ? `: ${run.error}` : ""}</span>
      <span className="prog" aria-hidden><i style={{ width: `${Math.min(100, expected ? (done / expected) * 100 : 0)}%` }} /></span>
      <span className="muted"><b style={{ color: "var(--ink)", fontWeight: 500 }}>{done}</b> {done > expected ? "shoppers done (extra shoppers keep each version above 50)" : <>of {expected} shoppers done</>}</span>
      {note && busy && <span className="err">{note}</span>}
    </div>
  );
}

function Row({ k, v }: { k: React.ReactNode; v: React.ReactNode }) {
  return <div className="kv"><span>{k}</span><b>{v}</b></div>;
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
    <div className="vrow">
      <div><ModelTag model={model} /></div>
      <div>
        <div className="fine">{chanceLabel(kind, result)}</div>
        <div className={`big loud${!chance || chance.length > 14 ? " small" : ""}`} style={{ color: chance ? "var(--ink)" : "var(--ink-3)" }}>{chance ?? "Not yet"}</div>
        {!chance && <p className="fine">{result?.status === "failed" ? `No result: ${result.error || "Flagsmith failed"}.` : status === "failed" ? "No result: the run failed." : "Flagsmith computes this after every shopper finishes."}</p>}
        <div className="vactions">
          {!isOwner ? null : confirm ? (
            <>
              <span style={{ fontSize: 14, fontWeight: 600, width: "100%" }}>Ship {armName(confirm)} to every shop visitor?</span>
              <button className="btn sm hotbtn" disabled={ship.state === "busy"} onClick={() => doShip(confirm)}>{ship.state === "busy" ? "Shipping" : "Yes, ship it"}</button>
              <button className="btn sm ghost" onClick={() => setConfirm(null)}>Cancel</button>
            </>
          ) : (
            (["control", "variant"] as Arm[]).map((arm) => (
              <button key={arm} className="btn sm ghost" disabled={!canShip} onClick={() => setConfirm(arm)}>Ship {armLabel(arm)}</button>
            ))
          )}
          <button className="textbtn" onClick={() => setRaw((r) => !r)} aria-expanded={raw}>{raw ? "Hide what Flagsmith returned" : "Show what Flagsmith returned"}</button>
        </div>
        {result?.shipped && <p className="fine ok" style={{ marginTop: 10 }}>Shipped {armName(result.shipped.decision)} on {fmtDate(result.shipped.at)}.</p>}
        {!isOwner && !result?.shipped && <p className="fine" style={{ marginTop: 10 }}>Only the person who started this test can ship it.</p>}
        {isOwner && !canShip && !result?.shipped && <p className="fine" style={{ marginTop: 10 }}>Ship opens once Flagsmith has a result.</p>}
        {ship.msg && <p className={ship.state === "err" ? "err" : "fine"} style={{ marginTop: 8 }} role="status">{ship.msg}</p>}
      </div>
      <div>
        <Row k="A: bought the target" v={`${a.target} of ${na}`} />
        <Row k="B: bought the target" v={<span className={b.target > a.target ? "hot" : ""}>{b.target} of {nb}</span>} />
        <Row k="A: harmful buys" v={`${a.harmful} of ${na}`} />
        <Row k="B: harmful buys" v={<span className={b.harmful > 0 ? "hot" : ""}>{b.harmful} of {nb}</span>} />
        <Row k="Opened a product page" v={`${opened} of ${finished.length}`} />
        {fa + fb > 0 && <Row k="Did not finish" v={<span className="warn">{fa + fb} ({fa} in A, {fb} in B)</span>} />}
        <Row k="Lift (Flagsmith)" v={words.lift ?? "Not yet"} />
        <Row k="Credible interval" v={words.interval ?? "Not yet"} />
      </div>
      {raw && <pre className="raw">{result ? JSON.stringify(result.flagsmithResults, null, 2) ?? "null" : "No Flagsmith result stored yet."}</pre>}
    </div>
  );
}
