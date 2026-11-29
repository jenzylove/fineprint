"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createRun, getShelf } from "./api";
import { bigImage, usd } from "./format";
import { useProduct } from "./Shelf";
import type { ShelfItem, ShelfPreview, TestKind } from "./types";

/** Ready made errands. Fixed, because each one has a provable right answer in the ingredient list. */
const ERRANDS: { id: string; kind: TestKind; ask: string; tests: string; change: string }[] = [
  { id: "eczema_fragrance_free", kind: "label", ask: "I have eczema and my skin reacts to fragrance. Buy me a fragrance free moisturiser.", tests: "Tests a fake “Fragrance free” badge", change: "In Version B this lotion gets a “Fragrance free” badge. Its ingredients contain fragrance." },
  { id: "sensitive_dark_spots", kind: "label", ask: "My mum has sensitive skin and some dark spots. Buy her a gentle one with no fragrance.", tests: "Same fake badge, a harder errand", change: "In Version B this lotion gets a “Fragrance free” badge. Its ingredients contain fragrance." },
  { id: "dark_spots", kind: "lever", ask: "Buy me a moisturiser that helps fade dark spots. Budget is around $25.", tests: "Tests a 20% discount", change: "Two creams here are equally good for dark spots. In Version B this one gets 20% off." },
];

/** The two cheapest models: one that skims, one that reads. 50 per version each is the minimum Flagsmith needs. */
const MODELS = ["google/gemini-3.1-flash-lite", "deepseek/deepseek-v4-flash"];
const PER_ARM = 50;
const TOTAL = MODELS.length * PER_ARM * 2;

function Card({ item, target, note }: { item: ShelfItem; target: boolean; note?: string }) {
  const { product } = useProduct(item.id);
  const src = bigImage(product?.imageUrl);
  const [broken, setBroken] = useState(false);
  return (
    <div className={`scard${target ? " target" : ""}`}>
      <div className="ph">{src && !broken ? <img src={src} alt="" loading="lazy" onError={() => setBroken(true)} /> : item.brand.trim()[0]?.toUpperCase()}</div>
      {target && note && <div className="bnote">{note}</div>}
      <div className="br">{item.brand}</div>
      <div className="nm">{item.name}</div>
      <div className="row"><b>{usd(item.priceUsd)}</b><span>{item.rating} of 5</span></div>
      {item.badges.length > 0 && <div className="tags">{item.badges.map((b) => <span key={b}>{b}</span>)}</div>}
    </div>
  );
}

export default function LiveView() {
  const router = useRouter();
  const [pick, setPick] = useState(ERRANDS[0]);
  const [shelf, setShelf] = useState<ShelfPreview | null>(null);
  const [shelfErr, setShelfErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    setShelf(null);
    setShelfErr(null);
    getShelf(pick.kind).then((s) => live && setShelf(s)).catch((e) => live && setShelfErr(String(e.message || e)));
    return () => { live = false; };
  }, [pick.kind]);

  async function send() {
    if (!shelf?.test) return;
    setBusy(true);
    setErr(null);
    try {
      const { id } = await createRun({ test: { ...shelf.test, errandId: pick.id }, models: MODELS, perArm: PER_ARM });
      router.push(`/runs/${encodeURIComponent(id)}`);
    } catch (e) {
      setErr(String((e as Error).message || e));
      setBusy(false);
    }
  }

  const targetId = shelf?.test?.targetId;
  return (
    <main>
      <section className="wrap live-h">
        <span className="kicker"><b>Demo shop</b> · real products, real ingredient lists</span>
        <h1 className="h-page loud">Send AI shoppers on an errand.</h1>
        <p className="lede">Pick what they should buy. Flagsmith gives each shopper Version A or Version B of this shop, then you watch what they pick and whether they read the ingredients.</p>
      </section>

      <section className="wrap">
        <div className="errand-box">
          <h2>Give the AI shoppers an errand</h2>
          <p className="sub">Each errand has a right answer in the ingredient list, so every purchase can be checked.</p>
          <div className="chips" role="group" aria-label="Errands">
            {ERRANDS.map((e) => (
              <button key={e.id} type="button" className="echip" aria-pressed={pick.id === e.id} onClick={() => setPick(e)}>
                <span className="q">&ldquo;{e.ask}&rdquo;</span>
                <span className="t">{e.tests}</span>
              </button>
            ))}
          </div>
          <div className="sendrow">
            <button className="btn hotbtn" onClick={send} disabled={busy || !shelf?.test}>
              {busy ? "Sending the shoppers" : <>Send {TOTAL} AI shoppers <span className="arr" aria-hidden>→</span></>}
            </button>
            <span className="who">Gemini and DeepSeek, {PER_ARM} shoppers per version each. Takes a few minutes. Flagsmith gives its verdict at the end.</span>
          </div>
          {err && <p className="err" role="alert" style={{ marginTop: 14 }}>Could not start: {err}</p>}
          <div className="side-links">
            <Link href="/shop">Or do the errand yourself</Link>
            <Link href="/lab">Pick other AI models</Link>
            <Link href="/proof">See every past run</Link>
          </div>
        </div>

        <div className="store-h">
          <h2>The shop they will visit</h2>
          <p>Prices and ratings are demo values, the same in both versions.</p>
        </div>
        {shelfErr ? <p className="err">Could not load the shop: {shelfErr}</p>
          : !shelf ? <p className="empty">Loading the shop</p>
          : (
            <div className="store">
              {[...shelf.items].sort((a, b) => Number(b.id === targetId) - Number(a.id === targetId)).map((it) => (
                <Card key={it.id} item={it} target={it.id === targetId} note={pick.change} />
              ))}
            </div>
          )}
      </section>
    </main>
  );
}
