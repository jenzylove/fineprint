"use client";
import { useEffect, useState } from "react";
import { getShopShelf, shopBuy } from "./api";
import { armName, verdictWord } from "./format";
import { Ingredients, ProductLabel, useProduct, vClass } from "./Shelf";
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
        <h1 style={{ fontSize: "clamp(44px, 7vw, 88px)", margin: "10px 0 16px" }}>Shop like an <em className="it red">AI</em> would.</h1>
        {errand && <p className="lede">Your errand: &ldquo;{errand.ask}&rdquo;</p>}
        <p className="muted" style={{ fontSize: 15 }}>Flagsmith picked which version of this shelf you see. You will find out which after you buy. Prices and ratings are demo shop values.</p>
      </section>

      <section className="wrap" style={{ paddingBottom: 56 }}>
        {bought && (
          <div className={`facts ${vClass(bought.verdict)}`} style={{ marginBottom: 24, borderColor: "var(--v)" }} role="status">
            <div className="eyebrow">Thanks for shopping</div>
            <h3>You saw {armName(bought.arm)}.</h3>
            <p style={{ margin: "6px 0 0" }}>{bought.verdict ? <>Your buy: <span className="chip">{verdictWord(bought.verdict)}</span> for this errand.</> : "Your buy is counted."}</p>
          </div>
        )}
        <hr className="bar thin" />
        {err ? <p className="err" style={{ padding: "20px 0" }}>Could not load the shop: {err}</p>
          : !shelf ? <p className="empty">Loading the shelf</p>
          : shelf.items.length === 0 ? <p className="empty">The shelf is empty.</p>
          : (
            <div className="shelf">
              {shelf.items.map((it) => (
                <ProductLabel key={it.id} id={it.id} name={it.name} brand={it.brand} price={it.priceUsd} rating={it.rating} badges={it.badges}>
                  <button className="btn sm ghost" style={{ marginTop: 10, position: "relative", zIndex: 2 }} onClick={() => setOpenId(it.id)}>Open</button>
                </ProductLabel>
              ))}
            </div>
          )}

        {openId && item && (
          <div className="facts" style={{ marginTop: 32 }}>
            <div className="eyebrow">{item.brand}</div>
            <h3 style={{ fontSize: 36 }}>{item.name}</h3>
            <hr className="bar" style={{ margin: "8px 0 12px" }} />
            <div className="eyebrow" style={{ marginBottom: 6 }}>Ingredients</div>
            {product ? <Ingredients product={product} large /> : <p className="inci">Loading ingredients</p>}
            {product?.sourceUrl && <p><a className="mono" style={{ fontSize: 12 }} href={product.sourceUrl} target="_blank" rel="noreferrer">Source: Open Beauty Facts</a></p>}
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <button className="btn" disabled={busy || !!bought} onClick={() => buy(item.id)}>{bought ? "Bought" : busy ? "Buying" : "Buy this one"}</button>
              <button className="btn ghost" onClick={() => setOpenId(null)}>Close</button>
            </div>
            {buyErr && <p className="err" role="alert" style={{ marginTop: 10 }}>Could not buy: {buyErr}</p>}
          </div>
        )}
      </section>
    </main>
  );
}
