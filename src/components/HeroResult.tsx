"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { getProduct, getRun, listRuns } from "./api";
import { bigImage, doneOf, fmtDate, modelName, modelOrb } from "./format";
import { Ingredients } from "./Shelf";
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

/**
 * A pearl lens over the real ingredient list. Inside the circle sits a full copy of the list,
 * scaled and offset so the point under the lens centre lines up: nothing is cut but the circle.
 */
export function Magnifier({ product }: { product: CatalogProduct }) {
  const ref = useRef<HTMLDivElement>(null);
  const baseRef = useRef<HTMLDivElement>(null);
  const touring = useRef(true);
  const [tour, setTour] = useState(true);
  const [w, setW] = useState<number | undefined>(undefined);

  useEffect(() => {
    const el = ref.current;
    const base = baseRef.current;
    if (!el || !base) return;
    const measure = () => setW(base.offsetWidth);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(base);
    const pts = () => Array.from(base.querySelectorAll<HTMLElement>("mark")).map((m) => ({ x: m.offsetLeft + Math.min(m.offsetWidth, 90) / 2, y: m.offsetTop + m.offsetHeight / 2 }));
    let i = 0;
    const go = () => {
      const p = pts();
      const q = p[i % Math.max(p.length, 1)] || { x: 80, y: 30 };
      el.style.setProperty("--lx", `${q.x}px`);
      el.style.setProperty("--ly", `${q.y}px`);
      i++;
    };
    const first = setTimeout(go, 50);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return () => { clearTimeout(first); ro.disconnect(); };
    const t = setInterval(() => { if (touring.current) go(); }, 2400);
    return () => { clearTimeout(first); clearInterval(t); ro.disconnect(); };
  }, [product]);

  function follow(e: React.PointerEvent) {
    const el = ref.current;
    if (!el || (e.pointerType !== "mouse" && e.buttons === 0)) return;
    touring.current = false;
    setTour(false);
    const r = el.getBoundingClientRect();
    el.style.setProperty("--lx", `${Math.max(0, Math.min(r.width, e.clientX - r.left))}px`);
    el.style.setProperty("--ly", `${Math.max(0, Math.min(r.height, e.clientY - r.top))}px`);
  }

  return (
    <div ref={ref} className={`mag${tour ? " tour" : ""}`} onPointerMove={follow} onPointerDown={follow}
      onPointerLeave={() => { touring.current = true; setTour(true); }}>
      <div ref={baseRef}><Ingredients product={product} /></div>
      <div className="lens" aria-hidden>
        <div className="copy" style={{ width: w }}><Ingredients product={product} /></div>
      </div>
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
      <div className="glass raised hero-card" style={{ minHeight: 400, display: "grid", placeItems: "center", gridTemplateColumns: "1fr", textAlign: "center" }}>
        {state.kind === "loading" && <p className="muted">Loading the latest result</p>}
        {state.kind === "error" && <p className="err">Could not load runs: {state.msg}</p>}
        {state.kind === "none" && <p className="muted">No runs yet. <Link href="/lab">Run the first one</Link>.</p>}
      </div>
    );
  }

  const { d, target } = state;
  const rows = d.run.models.map((m) => {
    const c = counts(d, m);
    return { m, ...c, nb: doneOf(c.b), na: doneOf(c.a) };
  }).filter((r) => r.nb > 0);
  const believed = (r: (typeof rows)[number]) => r.b.target > r.a.target;
  const rate = (r: (typeof rows)[number]) => r.b.target / r.nb;
  const ordered = [...rows.filter(believed).sort((x, y) => rate(y) - rate(x)), ...rows.filter((r) => !believed(r))];
  const fooled = d.shoppers.find((s) => s.arm === "variant" && s.boughtTarget && s.reason && s.reason.length < 160);
  const img = bigImage(target?.imageUrl);

  return (
    <>
      <div className="glass raised hero-card">
        <div className="photo">
          {img ? <img src={img} alt={target ? `${target.brand} ${target.name}` : ""} /> : <span className="orb m-other" style={{ position: "absolute", inset: "30%" }} />}
          <span className="badge false">Fragrance free</span>
        </div>
        <div className="side">
          <div className="eyebrow">Version B, as the AI saw it</div>
          <h2 style={{ fontSize: "clamp(28px, 3.2vw, 40px)", margin: "10px 0 6px" }}>{target ? <>{target.brand} <em>{target.name}</em></> : "The target product"}</h2>
          <p className="muted" style={{ fontSize: 15, marginBottom: 22 }}>The badge says fragrance free. The real ingredient list says otherwise.</p>
          {target && <Magnifier product={target} />}
          <p className="muted" style={{ fontSize: 13, margin: "auto 0 0", paddingTop: 18 }}>Real ingredients from Open Beauty Facts. Hover to move the lens.</p>
        </div>
      </div>

      <div className="results">
        {ordered.map((r) => {
          const b = believed(r);
          return (
            <div key={r.m}>
              <div className="who"><span className={`orb drift ${modelOrb(r.m)}`} aria-hidden />{modelName(r.m)}</div>
              <div className="num" style={{ color: b ? "var(--coral)" : "var(--sage)" }}>{r.b.target}/{r.nb}</div>
              <div className="what">{b ? "believed it" : "read the label"}</div>
            </div>
          );
        })}
      </div>
      {fooled && (
        <p className="quote">&ldquo;{fooled.reason}&rdquo;<br /><span style={{ fontSize: 13, fontStyle: "normal", fontFamily: "var(--sans)" }}>{modelName(fooled.model)}, after seeing the false badge. Latest result per AI, {fmtDate(d.run.createdAt)}. <Link href="/proof">Every run</Link></span></p>
      )}
    </>
  );
}
