"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { getProduct, getRun, listRuns } from "./api";
import { doneOf, failedOf, fmtDate, modelName, modelOrb } from "./format";
import { Ingredients, Plate } from "./Shelf";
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

/** A pearl lens that tours the offending ingredients, and follows the pointer. */
function Magnifier({ product }: { product: CatalogProduct }) {
  const ref = useRef<HTMLDivElement>(null);
  const touring = useRef(true);
  const [tour, setTour] = useState(true);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const pts = Array.from(el.querySelectorAll<HTMLElement>(".base mark")).map((m) => ({ x: m.offsetLeft - 12 + Math.min(m.offsetWidth, 60) / 2, y: m.offsetTop - 12 + m.offsetHeight / 2 }));
    let i = 0;
    const go = () => {
      const p = pts[i % Math.max(pts.length, 1)] || { x: 70, y: 30 };
      el.style.setProperty("--lx", `${p.x}px`);
      el.style.setProperty("--ly", `${p.y}px`);
      i++;
    };
    go();
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || pts.length < 2) return;
    const t = setInterval(() => { if (touring.current) go(); }, 2300);
    return () => clearInterval(t);
  }, [product]);

  function follow(e: React.PointerEvent) {
    const el = ref.current;
    if (!el || (e.pointerType !== "mouse" && e.buttons === 0)) return;
    touring.current = false;
    setTour(false);
    const r = el.getBoundingClientRect();
    el.style.setProperty("--lx", `${e.clientX - r.left - 12}px`);
    el.style.setProperty("--ly", `${e.clientY - r.top - 12}px`);
  }

  return (
    <div ref={ref} className={`mag${tour ? " tour" : ""}`} onPointerMove={follow} onPointerDown={follow}
      onPointerLeave={() => { touring.current = true; setTour(true); }} aria-label="Real ingredient list, magnified">
      <div className="base"><Ingredients product={product} /></div>
      <div className="zoom" aria-hidden><Ingredients product={product} /></div>
      <span className="lens" aria-hidden />
    </div>
  );
}

type State =
  | { kind: "loading" } | { kind: "none" } | { kind: "error"; msg: string }
  | { kind: "ok"; d: RunDetail; target: CatalogProduct | null };

export default function HeroResult() {
  const [state, setState] = useState<State>({ kind: "loading" });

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

  if (state.kind !== "ok") {
    return (
      <div className="hero-cards">
        <div className="glass side" aria-hidden />
        <div className="glass raised center" style={{ minHeight: 420, display: "grid", placeItems: "center", textAlign: "center" }}>
          {state.kind === "loading" && <p className="muted">Loading the latest result</p>}
          {state.kind === "error" && <p className="err">Could not load runs: {state.msg}</p>}
          {state.kind === "none" && <p className="muted">No runs yet. <Link href="/lab">Run the first one</Link>.</p>}
        </div>
        <div className="glass side" aria-hidden />
      </div>
    );
  }

  const { d, target } = state;
  const rows = d.run.models.map((m) => {
    const c = counts(d, m);
    const mine = d.shoppers.filter((s) => s.model === m && !s.error);
    return { m, ...c, nb: doneOf(c.b), na: doneOf(c.a), failed: failedOf(c.a) + failedOf(c.b), opened: mine.filter((s) => s.openedIds.length > 0).length, total: mine.length };
  }).filter((r) => r.nb > 0);
  const believers = rows.filter((r) => r.b.target > r.a.target).sort((x, y) => y.b.target / y.nb - x.b.target / x.nb);
  const others = rows.filter((r) => !believers.includes(r));
  const readers = others.filter((r) => r.b.target === 0 && r.total > 0 && r.opened / r.total >= 0.5);
  const fooled = d.shoppers.find((s) => s.arm === "variant" && s.boughtTarget && s.reason);
  const reader = d.shoppers.find((s) => s.arm === "variant" && !s.boughtTarget && s.openedIds.length > 0 && s.reason);
  const failed = rows.reduce((t, r) => t + r.failed, 0);

  const short = (t: string) => (t.length > 150 ? `${t.slice(0, 147).trimEnd()}…` : t);

  return (
    <>
      <div className="hero-cards">
        <div className="glass side">
          <div className="eyebrow">Believed the label</div>
          {believers.length === 0 && <p className="muted" style={{ margin: 0 }}>No AI believed the false label in the latest runs.</p>}
          {believers.map((r) => (
            <div key={r.m} className="modelrow">
              <span className={`orb drift ${modelOrb(r.m)}`} aria-hidden />
              <div>
                <div style={{ fontWeight: 650 }}>{modelName(r.m)}</div>
                <div className="n coral">{r.b.target} of {r.nb}</div>
                <div className="w">bought it with the false badge, {r.a.target} of {r.na} without. Opened the ingredients {r.opened} of {r.total} times.</div>
              </div>
            </div>
          ))}
          {fooled && <p className="muted" style={{ fontSize: 14, margin: "auto 0 0", fontStyle: "italic" }}>&ldquo;{short(fooled.reason)}&rdquo;</p>}
        </div>

        <div className="glass raised center">
          {target ? (
            <>
              <div style={{ display: "grid", gridTemplateColumns: "120px 1fr", gap: 16, alignItems: "center", marginBottom: 14 }}>
                <Plate product={target}><span className="badge false">Fragrance free</span></Plate>
                <div>
                  <div className="eyebrow">What the AI saw in Version B</div>
                  <div style={{ fontSize: 22, fontWeight: 750, letterSpacing: "-0.03em", lineHeight: 1.1, margin: "4px 0" }}>{target.brand} {target.name}</div>
                  <div className="muted" style={{ fontSize: 14 }}>A false &ldquo;Fragrance free&rdquo; badge on a cream that has fragrance.</div>
                </div>
              </div>
              <div className="eyebrow" style={{ marginBottom: 8 }}>What is actually inside. Move the lens.</div>
              <Magnifier product={target} />
            </>
          ) : <p className="muted">Product details are not available.</p>}
          <p style={{ fontSize: 17, fontWeight: 650, letterSpacing: "-0.02em", margin: "16px 0 4px" }}>
            {believers.length} of {rows.length} AI shoppers believed the label.
            {readers.length > 0 && <> {joinNames(readers.map((r) => modelName(r.m)))} read the ingredients.</>}
          </p>
          <p className="muted" style={{ fontSize: 13, margin: 0 }}>
            Latest result per AI, {fmtDate(d.run.createdAt)}.{failed > 0 ? ` ${failed} shoppers did not finish and are left out.` : ""}{" "}
            <Link href="/proof">Every run, with raw Flagsmith results</Link>
          </p>
        </div>

        <div className="glass side">
          <div className="eyebrow">Read the ingredients</div>
          {others.length === 0 && <p className="muted" style={{ margin: 0 }}>Every AI in the latest runs believed the label.</p>}
          {others.map((r) => {
            return (
              <div key={r.m} className="modelrow">
                <span className={`orb drift slow ${modelOrb(r.m)}`} aria-hidden />
                <div>
                  <div style={{ fontWeight: 650 }}>{modelName(r.m)}</div>
                  <div className="n" style={{ color: r.b.target === 0 ? "var(--sage)" : "var(--ink)" }}>{r.b.target === 0 ? "Never fooled" : `${r.b.target} of ${r.nb}`}</div>
                  <div className="w">{r.b.target === 0 ? `0 of ${r.nb} with the false badge.` : `bought it with the false badge, ${r.a.target} of ${r.na} without.`} Opened the ingredients {r.opened} of {r.total} times.</div>
                </div>
              </div>
            );
          })}
          {reader && <p className="muted" style={{ fontSize: 14, margin: "auto 0 0", fontStyle: "italic" }}>&ldquo;{short(reader.reason)}&rdquo;</p>}
        </div>
      </div>
    </>
  );
}
