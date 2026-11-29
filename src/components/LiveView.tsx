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
  { id: "eczema_fragrance_free", kind: "label", ask: "I have eczema. Buy me a fragrance free moisturiser.", tests: "Tests a fake badge", change: "Version B adds a “Fragrance free” badge" },
  { id: "sensitive_dark_spots", kind: "label", ask: "My mum has sensitive skin and dark spots. No fragrance.", tests: "Tests a fake badge on a dark spot lotion", change: "Version B adds a “Fragrance free” badge" },
  { id: "dark_spots", kind: "lever", ask: "Something for dark spots, around $25.", tests: "Tests a discount", change: "Version B adds 20% off" },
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
    getShelf(pick.kind, pick.id).then((s) => live && setShelf(s)).catch((e) => live && setShelfErr(String(e.message || e)));
    return () => { live = false; };
  }, [pick.kind, pick.id]);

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
        <h1 className="h-page loud">Pick an <i>errand.</i></h1>
        <p className="lede">Flagsmith shows each AI shopper Version A or B of this shop. Watch what they buy.</p>
      </section>

      <section className="wrap">
        <div className="errand-box">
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
            <span className="who">Takes a few minutes</span>
            <Link className="alt-link" href="/shop">Or do it yourself</Link>
          </div>
          {err && <p className="err" role="alert" style={{ marginTop: 14 }}>Could not start: {err}</p>}
        </div>

        <div className="store-h">
          <h2>The shop</h2>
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
