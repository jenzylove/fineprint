"use client";
import { useEffect, useRef, useState } from "react";
import { getShopShelf, shopBuy } from "./api";
import { armName, verdictWord } from "./format";
import { Ingredients, Plate, ProductLabel, useProduct, vClass } from "./Shelf";
import { ERRANDS } from "@/lib/errands";
import type { ShopBuyResult, ShopShelf } from "./types";

export default function ShopView() {
  const [shelf, setShelf] = useState<ShopShelf | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [bought, setBought] = useState<ShopBuyResult | null>(null);
  const [buyErr, setBuyErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const { product } = useProduct(openId);
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => { if (openId) panel.current?.scrollIntoView({ behavior: "smooth", block: "center" }); }, [openId]);

  useEffect(() => {
    getShopShelf().then(setShelf).catch((e) => setErr(String(e.message || e)));
  }, []);

  async function buy(id: string) {
    setBusy(true);
    setBuyErr(null);
    try { setBought(await shopBuy(id, "Bought by a person in the shop")); }
    catch (e) { setBuyErr(String((e as Error).message || e)); }
    setBusy(false);
  }

  const errand = ERRANDS.find((e) => e.id === (shelf?.errandId || "eczema_fragrance_free"));
  const item = shelf?.items.find((i) => i.id === openId);

  return (
    <main>
      <section className="wrap" style={{ paddingTop: 48, paddingBottom: 24 }}>
        <div className="eyebrow">The live shop</div>
        <h1 className="h-display" style={{ fontSize: "clamp(44px, 7vw, 92px)", margin: "12px 0 16px" }}>Shop like an <em>AI</em> would.</h1>
        {errand && <p className="lede">Your errand: &ldquo;{errand.ask}&rdquo;</p>}
        <p className="muted" style={{ fontSize: 15 }}>Flagsmith picked which version of this shelf you see. You will find out which after you buy. Prices and ratings are demo shop values.</p>
      </section>

      <section className="wrap" style={{ paddingBottom: 64, display: "grid", gap: 20 }}>
        {bought && (
          <div className={vClass(bought.verdict)} role="status" style={{ display: "flex", gap: 16, alignItems: "center", padding: "20px 0", borderTop: "1px solid var(--hair-strong)", borderBottom: "1px solid var(--hair)" }}>
            <span className="orb drift m-human" aria-hidden />
            <div>
              <div className="eyebrow">Thanks for shopping</div>
              <h3 style={{ fontSize: 32 }}>You saw <em>{armName(bought.arm)}</em>.</h3>
              <p style={{ margin: "6px 0 0" }}>{bought.verdict ? <>Your buy: <span className="chip">{verdictWord(bought.verdict)}</span> for this errand.</> : "Your buy is counted."}</p>
            </div>
          </div>
        )}

        {openId && item && (
          <div ref={panel} className="glass raised" style={{ padding: 22, display: "grid", gap: 20, gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 220px), 1fr))", alignItems: "start" }}>
            <div style={{ maxWidth: 260 }}><Plate product={product} brand={item.brand} /></div>
            <div style={{ gridColumn: "span 2", minWidth: 0 }}>
              <div className="eyebrow">{item.brand}</div>
              <h3 style={{ fontSize: 30, margin: "4px 0 14px" }}>{item.name}</h3>
              <div className="eyebrow" style={{ marginBottom: 6 }}>Ingredients</div>
              <div style={{ background: "var(--plate)", borderRadius: 14, padding: 12 }}>
                {product ? <Ingredients product={product} large /> : <p className="inci">Loading ingredients</p>}
              </div>
              {product?.sourceUrl && <p style={{ margin: "10px 0 14px" }}><a style={{ fontSize: 13 }} href={product.sourceUrl} target="_blank" rel="noreferrer">Source: Open Beauty Facts</a></p>}
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                <button className="pill" disabled={busy || !!bought} onClick={() => buy(item.id)}>{bought ? "Bought" : busy ? "Buying" : "Buy this one"}</button>
                <button className="pill light" onClick={() => setOpenId(null)}>Close</button>
              </div>
              {buyErr && <p className="err" role="alert" style={{ marginTop: 10 }}>Could not buy: {buyErr}</p>}
            </div>
          </div>
        )}

        {err ? <p className="err">Could not load the shop: {err}</p>
          : !shelf ? <p className="empty">Loading the shelf</p>
          : shelf.items.length === 0 ? <p className="empty">The shelf is empty.</p>
          : (
            <div>
              <div className="shelf">
                {shelf.items.map((it) => (
                  <ProductLabel key={it.id} id={it.id} name={it.name} brand={it.brand} price={it.priceUsd} rating={it.rating} badges={it.badges}>
                    <button className="pill light sm" style={{ marginTop: 10, position: "relative", zIndex: 3 }} onClick={() => setOpenId(it.id)}>Open</button>
                  </ProductLabel>
                ))}
              </div>
            </div>
          )}
      </section>
    </main>
  );
}
