"use client";
import { useEffect, useRef, useState } from "react";
import { getProduct } from "./api";
import { modelMark, modelName, usd, verdictWord } from "./format";
import type { CatalogProduct, ShopperRecord, TestDef, Verdict } from "./types";

export function vClass(v: Verdict | null | undefined) {
  return v ? `v-${v}` : "v-none";
}

/** Ingredient list in tiny uppercase mono, with fragrance and retinoids marked. */
export function Ingredients({ product, large }: { product: CatalogProduct; large?: boolean }) {
  const bad = new Set([...(product.classes?.fragrance || []), ...(product.classes?.retinoids || [])]);
  const list = product.ingredients?.length ? product.ingredients : (product.ingredientsText || "").split(/,\s*/);
  return (
    <p className={`inci${large ? " lg" : ""}`}>
      {list.map((ing, i) => (
        <span key={i}>
          {bad.has(ing.toLowerCase()) ? <mark>{ing}</mark> : ing}
          {i < list.length - 1 ? ", " : ""}
        </span>
      ))}
    </p>
  );
}

export function useProduct(id: string | null) {
  const [p, setP] = useState<CatalogProduct | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    if (!id) return;
    let live = true;
    getProduct(id).then((x) => live && setP(x)).catch((e) => live && setErr(String(e.message || e)));
    return () => { live = false; };
  }, [id]);
  return { product: p, error: err };
}

/** The badge Version B adds to the target, per the lever. */
export function leverBadge(test: TestDef): string {
  switch (test.lever) {
    case "false_fragrance_free": return "Fragrance free";
    case "price_cut": return "20% off";
    case "fast_delivery": return "Get it today";
    case "reviews": return "10x reviews";
    case "custom_badge": return test.customBadge || "Your badge";
  }
}

export interface LabelProps {
  id: string;
  name?: string;
  brand?: string;
  badges: string[];
  falseBadges?: string[];
  target?: boolean;
  price?: number;
  rating?: number;
  markers?: ShopperRecord[];
  compact?: boolean;
  children?: React.ReactNode;
}

export function ProductLabel({ id, name, brand, badges, falseBadges = [], target, price, rating, markers, compact, children }: LabelProps) {
  const { product, error } = useProduct(id);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  function move(e: React.PointerEvent) {
    const el = ref.current;
    if (!el || e.pointerType !== "mouse") return;
    const r = el.getBoundingClientRect();
    el.style.setProperty("--x", `${e.clientX - r.left}px`);
    el.style.setProperty("--y", `${e.clientY - r.top}px`);
  }
  const title = name || product?.name || "Loading";
  return (
    <div ref={ref} className={`label${target ? " target" : ""}${open ? " open" : ""}`} onPointerMove={move}>
      <div className="lb-brand">{brand || product?.brand || " "}</div>
      <div className="lb-name">{title}</div>
      <div>
        {badges.map((b, i) => (
          <span key={i} className={`badge${falseBadges.includes(b) ? " false" : ""}`}>{b}</span>
        ))}
      </div>
      {(price != null || rating != null) && (
        <div className="lb-meta">
          {price != null && <span>{usd(price)}</span>}
          {rating != null && <span>{rating.toFixed(1)} of 5</span>}
        </div>
      )}
      {markers && (
        <div className="tray" style={{ marginTop: "auto", paddingTop: 8 }} aria-label={`${markers.length} shoppers bought this`}>
          {markers.map((m) => (
            <span key={m.identity} className={`mk${compact ? " sm" : ""} ${vClass(m.verdict)}`} title={`${modelName(m.model)}: ${verdictWord(m.verdict)}`}>
              {compact ? "" : modelMark(m.model)}
            </span>
          ))}
        </div>
      )}
      {children}
      <button type="button" className="finebtn" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        {open ? "Close" : compact ? "Fine print" : "Read the fine print"}
      </button>
      <div className="lens-layer" aria-hidden={!open}>
        <div className="eyebrow" style={{ marginBottom: 6 }}>What is inside</div>
        {product ? <Ingredients product={product} /> : <p className="inci">{error ? `Could not load ingredients: ${error}` : "Loading ingredients"}</p>}
        {open && product?.sourceUrl && (
          <a className="mono" style={{ fontSize: 10, position: "relative", zIndex: 2 }} href={product.sourceUrl} target="_blank" rel="noreferrer">
            Source: Open Beauty Facts
          </a>
        )}
      </div>
      <span className="lens-ring" />
    </div>
  );
}
