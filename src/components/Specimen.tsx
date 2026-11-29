"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { armName, usd, verdictWord } from "./format";
import { modelRows, useCountUp, useFinding } from "./findings";
import ModelTag from "./ModelTag";
import { Ingredients, Thumb, leverBadge } from "./Shelf";
import { getShelf } from "./api";
import type { Arm, ShelfItem, ShopperRecord } from "./types";

/**
 * The hero instrument: one real listing, the flag that decides which version a shopper sees,
 * the real ingredient list beside it, and one bar for every real AI shopper in the latest run.
 */
export default function Specimen() {
  const state = useFinding("label");
  const [arm, setArm] = useState<Arm>("variant");
  const [pick, setPick] = useState<ShopperRecord | null>(null);
  const [item, setItem] = useState<ShelfItem | null>(null);
  const auto = useRef(true);

  const d = state.kind === "ok" ? state.v.d : null;
  const target = state.kind === "ok" ? state.v.target : null;
  const rows = useMemo(() => (d ? modelRows(d) : []), [d]);

  useEffect(() => {
    if (!d) return;
    getShelf("label", d.run.test.errandId).then((s) => setItem(s.items.find((i) => i.id === d.run.test.targetId) || null)).catch(() => {});
  }, [d]);

  // The flag flips by itself until someone touches it.
  useEffect(() => {
    if (!d || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => { if (auto.current) { setPick(null); setArm((a) => (a === "variant" ? "control" : "variant")); } }, 6500);
    return () => clearInterval(t);
  }, [d]);

  const fooledTotal = rows.reduce((s, r) => s + r.b.target, 0);
  const shownTotal = rows.reduce((s, r) => s + r.nb, 0);
  const tally = useCountUp(fooledTotal);

  if (state.kind !== "ok" || !d) {
    return (
      <div className="inst" style={{ minHeight: 380, display: "grid", placeItems: "center" }}>
        {state.kind === "loading" && <p className="eyebrow">Loading the latest real run</p>}
        {state.kind === "error" && <p className="err">Could not load runs: {state.msg}</p>}
        {state.kind === "none" && <p className="eyebrow">No runs yet. <Link href="/lab">Run the first one</Link></p>}
      </div>
    );
  }

  const badge = leverBadge(d.run.test);
  const isB = arm === "variant";
  const lane = (m: string) => d.shoppers.filter((s) => s.model === m && s.arm === arm).sort((x, y) => x.createdAt.localeCompare(y.createdAt));
  const fallback = d.shoppers.find((s) => s.arm === arm && !s.error && s.boughtTarget === isB && s.reason && s.reason.length < 150) || null;
  const shown = pick && pick.arm === arm ? pick : fallback;
  const frag = target?.classes.fragrance || [];
  const stop = () => { auto.current = false; };

  return (
    <div className="inst">
      <div className="inst-bar">
        <span className="eyebrow"><b>Test shelf 01: skincare</b> · real AI shoppers, latest result per model</span>
        <span className="flag">
          <span className="eyebrow">Flagsmith shows each shopper</span>
          <button type="button" className="switch" data-arm={arm} onClick={() => { stop(); setPick(null); setArm(isB ? "control" : "variant"); }} aria-label={`Showing ${armName(arm)}. Switch version`}>
            <span>Version A</span><span>Version B</span>
          </button>
        </span>
      </div>

      <div className="inst-grid">
        <div>
          <div className="pane-h"><span className="eyebrow"><b>What the AI saw</b></span><span className="eyebrow">{armName(arm)}</span></div>
          <div className="listing-big">
            <div className="row">
              <Thumb product={target} />
              <div>
                <div className="br">{target?.brand || "Target product"}</div>
                <div className="nm">{target?.name}</div>
              </div>
            </div>
            {isB
              ? <span key="b" className="shout loud">{badge}</span>
              : <span key="a" className="shout loud none">No badge</span>}
            {item && (
              <div className="facts">
                <div><b>{usd(item.priceUsd)}</b>price</div>
                <div><b>{item.rating.toFixed(1)}</b>of 5</div>
                <div><b>{item.reviewCount}</b>reviews</div>
              </div>
            )}
            <p className="fine">This is all a shopper sees on the shelf. The ingredients are one click away, on the product page.</p>
          </div>
        </div>

        <div className="truth">
          <div className="pane-h"><span className="eyebrow"><b>What was true</b></span><span className="eyebrow">both versions</span></div>
          <div className="scanbox">{target ? <Ingredients product={target} /> : <p className="inci">Loading the ingredient list</p>}</div>
          {frag.length > 0 && <div className="stamp">Fragrance found: {frag.length} of {target?.ingredients.length} ingredients</div>}
          {target?.sourceUrl && <p className="fine" style={{ marginTop: 10 }}>The real list, from <a href={target.sourceUrl} target="_blank" rel="noreferrer">Open Beauty Facts</a>.</p>}
        </div>

        <div>
          <div className="pane-h">
            <span className="eyebrow"><b>Who bought it</b> · {isB ? "with the badge" : "without the badge"}</span>
            <span className="key"><span><i className="fooled" />bought it</span><span><i className="read" />bought a safe one</span></span>
          </div>
          <div className="lanes" key={arm}>
            {rows.map((r) => {
              const c = isB ? r.b : r.a;
              const n = isB ? r.nb : r.na;
              return (
                <div className="lane" key={r.m}>
                  <ModelTag model={r.m} />
                  <div className="bars">
                    {lane(r.m).map((s, i) => (
                      <button key={s.identity} type="button" tabIndex={-1} style={{ ["--i" as string]: i }}
                        className={`bar ${s.error ? "failed" : s.boughtTarget ? "fooled" : s.verdict === "right" ? "read" : "wrong"}${shown?.identity === s.identity ? " on" : ""}`}
                        aria-label={`${verdictWord(s.verdict)}: ${s.reason}`}
                        onMouseEnter={() => { stop(); setPick(s); }} onClick={() => { stop(); setPick(s); }} />
                    ))}
                  </div>
                  <div className="n"><b className={c.target > 0 ? "hot" : ""}>{c.target}/{n}</b><span>bought it</span></div>
                </div>
              );
            })}
          </div>
          <div className="readout" aria-live="polite">
            {shown ? (
              <>
                <span className="eyebrow" style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
                  <ModelTag model={shown.model} />
                  <span>{shown.error ? "did not finish" : verdictWord(shown.verdict)} · {shown.openedIds.length ? `opened ${shown.openedIds.length} product ${shown.openedIds.length === 1 ? "page" : "pages"}` : "never opened the product page"}</span>
                </span>
                <q>{shown.reason || "No reason given"}</q>
              </>
            ) : <span className="eyebrow">Point at a bar to read why that shopper bought.</span>}
          </div>
        </div>
      </div>

      <div className="inst-foot">
        <span className="tally"><b>{tally}</b>of {shownTotal} AI shoppers who saw the badge bought a lotion with fragrance for someone who reacts to it.</span>
        <span className="eyebrow">One bar is one real AI shopper. Point at a bar to read its reason. <Link href="/proof">See every run</Link></span>
      </div>
    </div>
  );
}
