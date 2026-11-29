"use client";
import { useEffect, useState } from "react";
import { getProduct } from "./api";
import { bigImage, modelName, usd, verdictWord } from "./format";
import type { CatalogProduct, ShopperRecord, TestDef, Verdict } from "./types";

export function vClass(v: Verdict | null | undefined) {
  return v ? `v-${v}` : "v-none";
}

/** The real ingredient list, set as fine print, with fragrance and retinoids marked. */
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

/** Small product photo; the brand initial when there is no photo. */
export function Thumb({ product, brand, lg }: { product: CatalogProduct | null; brand?: string; lg?: boolean }) {
  const [broken, setBroken] = useState(false);
  const src = lg ? bigImage(product?.imageUrl) : product?.imageUrl;
  return (
    <span className={`thumb${lg ? " lg" : ""}`}>
      {src && !broken
        ? <img src={src} alt="" loading="lazy" onError={() => setBroken(true)} />
        : (brand || product?.brand || "?").trim()[0]?.toUpperCase()}
    </span>
  );
}

export interface ListingProps {
  id: string;
  name?: string;
  brand?: string;
  badges: string[];
  /** Badges that are not true. */
  falseBadges?: string[];
  /** Honest badges that Version B added. */
  changedBadges?: string[];
  target?: boolean;
  targetNote?: string;
  price?: number;
  wasPrice?: number;
  rating?: number;
  /** Shoppers who bought this product: one bar each, coloured by the verdict. */
  markers?: ShopperRecord[];
  children?: React.ReactNode;
}

/** One product on a shelf, the way a shop page lists it, with its fine print one tap away. */
export function Listing({ id, name, brand, badges, falseBadges = [], changedBadges = [], target, targetNote, price, wasPrice, rating, markers, children }: ListingProps) {
  const { product, error } = useProduct(id);
  const [open, setOpen] = useState(false);
  return (
    <div className={`item${target ? " target" : ""}`}>
      <Thumb product={product} brand={brand} />
      <div style={{ minWidth: 0 }}>
        <div className="br">{brand || product?.brand || " "}{target && targetNote ? <span className="hot"> · {targetNote}</span> : null}</div>
        <div className="nm" title={name || product?.name}>{name || product?.name || "Loading"}</div>
      </div>
      {markers ? (
        <div className={`cnt${markers.length ? "" : " zero"}`} aria-label={`${markers.length} shoppers bought this`}>{markers.length}</div>
      ) : (
        <div className="meta">
          {price != null && <b>{wasPrice != null && wasPrice !== price ? <s>{usd(wasPrice)}</s> : null}{usd(price)}</b>}
          {rating != null && <span>{rating.toFixed(1)} of 5</span>}
        </div>
      )}
      <div className="sub">
        {badges.map((b, i) => (
          <span key={i} className={`badge${falseBadges.includes(b) ? " false" : changedBadges.includes(b) ? " changed" : ""}`}>{b}</span>
        ))}
        <button type="button" className="finebtn" onClick={() => setOpen((o) => !o)} aria-expanded={open}>{open ? "Hide the fine print" : "Read the fine print"}</button>
        {children}
      </div>
      {markers && markers.length > 0 && (
        <div className="stack" aria-hidden>
          {markers.map((m) => (
            <span key={m.identity} className={`bar ${vClass(m.verdict)}`} title={`${modelName(m.model)}: ${verdictWord(m.verdict)}`} />
          ))}
        </div>
      )}
      {open && (
        <div className="reveal">
          {product ? <Ingredients product={product} /> : <p className="inci">{error ? `Could not load ingredients: ${error}` : "Loading ingredients"}</p>}
          {product?.sourceUrl && <a className="fine" style={{ display: "inline-block", marginTop: 6 }} href={product.sourceUrl} target="_blank" rel="noreferrer">Source: Open Beauty Facts</a>}
        </div>
      )}
    </div>
  );
}
