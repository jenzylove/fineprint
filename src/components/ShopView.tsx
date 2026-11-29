"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { getShopShelf, shopBuy } from "./api";
import { armName, usd, verdictWord } from "./format";
import { Ingredients, Listing, Thumb, useProduct, vClass } from "./Shelf";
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
  useEffect(() => { if (openId && window.innerWidth < 1080) panel.current?.scrollIntoView({ behavior: "smooth", block: "start" }); }, [openId]);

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
      <section className="wrap page-h">
        <span className="eyebrow">The live shop · test shelf 01: skincare</span>
        <h1 className="h-page loud">Now you are the shopper<span className="hot">.</span></h1>
        {errand && <p className="lede" style={{ maxWidth: 760 }}>Your errand, the same one the AI shoppers get: <b>&ldquo;{errand.ask}&rdquo;</b></p>}
        <p className="fine" style={{ marginTop: 14 }}>Flagsmith already picked which version of this shelf you see. You find out which one after you buy. Nothing is charged.</p>
      </section>

      <section className="wrap shopgrid">
        <div style={{ borderTop: "2px solid var(--ink)" }}>
          {err ? <p className="err" style={{ padding: "20px 0" }}>Could not load the shop: {err}</p>
            : !shelf ? <p className="empty">Loading the shelf</p>
            : shelf.items.length === 0 ? <p className="empty">The shelf is empty.</p>
            : (
              <div className="shelf">
                {shelf.items.map((it) => (
                  <Listing key={it.id} id={it.id} name={it.name} brand={it.brand} price={it.priceUsd} rating={it.rating} badges={it.badges}>
                    <button className="finebtn" style={{ color: "var(--ink)" }} onClick={() => setOpenId(it.id)}>Open the product page</button>
                  </Listing>
                ))}
              </div>
            )}
        </div>

        <div ref={panel} className="detail">
          {bought && (
            <div className={`bought ${vClass(bought.verdict)}`} role="status">
              <span className="eyebrow">Thanks for shopping</span>
              <h3 className="loud">You saw {armName(bought.arm)}<span className="hot">.</span></h3>
              <p>{bought.verdict ? <>Your buy: <span className="chip" style={{ fontSize: 12 }}>{verdictWord(bought.verdict)}</span> for this errand, checked against the real ingredient list.</> : "Your buy is counted."}</p>
              <p className="fine" style={{ marginTop: 8 }}>Now see how the AI shoppers did on the same shelf. <Link href="/#finding">Read the finding</Link></p>
            </div>
          )}
          {openId && item ? (
            <>
              <div style={{ display: "flex", gap: 16, alignItems: "center" }}>
                <Thumb product={product} brand={item.brand} lg />
                <div>
                  <span className="eyebrow">{item.brand}</span>
                  <h3 className="loud">{item.name}</h3>
                </div>
              </div>
              <div className="facts" style={{ margin: "4px 0 18px" }}>
                <div><b>{usd(item.priceUsd)}</b>price</div>
                <div><b>{item.rating.toFixed(1)}</b>of 5</div>
                <div><b>{item.reviewCount}</b>reviews</div>
              </div>
              <span className="eyebrow" style={{ display: "block", marginBottom: 8 }}>The fine print: ingredients</span>
              {product ? <Ingredients product={product} large /> : <p className="inci">Loading ingredients</p>}
              {product?.sourceUrl && <p className="fine" style={{ margin: "10px 0 0" }}><a href={product.sourceUrl} target="_blank" rel="noreferrer">Source: Open Beauty Facts</a></p>}
              <div className="cta" style={{ marginTop: 22 }}>
                <button className="btn hotbtn" disabled={busy || !!bought} onClick={() => buy(item.id)}>{bought ? "Bought" : busy ? "Buying" : "Buy this one"}</button>
                <button className="btn ghost" onClick={() => setOpenId(null)}>Close</button>
              </div>
              {buyErr && <p className="err" role="alert" style={{ marginTop: 10 }}>Could not buy: {buyErr}</p>}
            </>
          ) : !bought ? (
            <>
              <span className="eyebrow">Product page</span>
              <h3 className="loud" style={{ color: "var(--ink-3)" }}>Open a product to read inside. Or just trust the badges.</h3>
              <p className="fine">That is the choice every AI shopper makes here. Some open the product page and read the ingredients. Some never do.</p>
            </>
          ) : null}
        </div>
      </section>
    </main>
  );
}
