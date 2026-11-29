"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createRun, getShelf } from "./api";
import { DEFAULT_MODELS, LEVER_NAMES, modelMaker } from "./format";
import ModelTag from "./ModelTag";
import { Listing } from "./Shelf";
import { ERRANDS } from "@/lib/errands";
import type { Arm, Lever, ShelfPreview, TestKind } from "./types";

/** Shopper cap per test, enforced by the API (RUN_BUDGET_SHOPPERS). */
const RUN_CAP = 600;

const ERRANDS_FOR: Record<TestKind, string[]> = {
  label: ["eczema_fragrance_free", "sensitive_dark_spots"],
  lever: ["dark_spots", "pregnant_dark_spots"],
};
const LEVERS_FOR: Record<TestKind, Lever[]> = {
  label: ["false_fragrance_free", "custom_badge"],
  lever: ["price_cut", "fast_delivery", "reviews", "custom_badge"],
};

export default function LabView() {
  const router = useRouter();
  const [kind, setKind] = useState<TestKind>("label");
  const [errandId, setErrandId] = useState(ERRANDS_FOR.label[0]);
  const [lever, setLever] = useState<Lever>("false_fragrance_free");
  const [custom, setCustom] = useState("");
  const [models, setModels] = useState<string[]>(DEFAULT_MODELS.filter((m) => !m.startsWith("openai/")));
  const [perArm, setPerArm] = useState(50);
  const [shelf, setShelf] = useState<ShelfPreview | null>(null);
  const [shelfErr, setShelfErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [runErr, setRunErr] = useState<string | null>(null);
  const [view, setView] = useState<Arm>("variant");

  useEffect(() => {
    let live = true;
    setShelf(null);
    setShelfErr(null);
    getShelf(kind, errandId).then((s) => live && setShelf(s)).catch((e) => live && setShelfErr(String(e.message || e)));
    return () => { live = false; };
  }, [kind, errandId]);

  function pickKind(k: TestKind) {
    setKind(k);
    setErrandId(ERRANDS_FOR[k][0]);
    setLever(LEVERS_FOR[k][0]);
  }

  const badgeB =
    lever === "custom_badge" ? custom.trim() || "Your badge" :
    lever === "false_fragrance_free" ? "Fragrance free" :
    lever === "price_cut" ? "20% off" : lever === "fast_delivery" ? "Get it today" : "10x reviews";
  const targetId = shelf?.test?.targetId;
  const total = models.length * perArm * 2;
  const overCap = total > RUN_CAP;
  const canRun = !overCap && models.length > 0 && !!shelf && shelf.items.length > 0 && !(lever === "custom_badge" && !custom.trim()) && !busy;
  const isB = view === "variant";

  async function run() {
    setBusy(true);
    setRunErr(null);
    try {
      const test = shelf?.test
        ? { ...shelf.test, kind, errandId, lever, ...(lever === "custom_badge" ? { customBadge: custom.trim() } : {}) }
        : { preset: kind };
      const { id } = await createRun({ test, models, perArm });
      router.push(`/runs/${encodeURIComponent(id)}`);
    } catch (e) {
      setRunErr(String((e as Error).message || e));
      setBusy(false);
    }
  }

  return (
    <main>
      <section className="wrap page-h">
        <span className="eyebrow">The lab · test shelf 01: skincare</span>
        <h1 className="h-page loud">Set up a test<span className="hot">.</span></h1>
        <p className="lede">Pick what Version B changes and which AI shoppers to send. Flagsmith decides which version each shopper sees, then counts what they bought.</p>
      </section>

      <section className="wrap bench">
        <div>
          <div className="steps">
            <div className="step">
              <div className="no loud">1</div>
              <div>
                <h3>The test</h3>
                <div className="seg" role="radiogroup">
                  <label className="opt block"><input type="radio" name="kind" checked={kind === "label"} onChange={() => pickKind("label")} /><span><span><b>Badge or truth.</b> Does a badge beat what is actually inside?</span></span></label>
                  <label className="opt block"><input type="radio" name="kind" checked={kind === "lever"} onChange={() => pickKind("lever")} /><span><span><b>What wins an AI buyer.</b> Two equally good products; one gets a nudge.</span></span></label>
                </div>
              </div>
            </div>

            <div className="step">
              <div className="no loud">2</div>
              <div>
                <h3>The errand each shopper is given</h3>
                <div className="seg" role="radiogroup">
                  {ERRANDS.filter((e) => ERRANDS_FOR[kind].includes(e.id)).map((e) => (
                    <label key={e.id} className="opt block"><input type="radio" name="errand" checked={errandId === e.id} onChange={() => setErrandId(e.id)} /><span>&ldquo;{e.ask}&rdquo;</span></label>
                  ))}
                </div>
                <p className="fine">How a buy is scored: {ERRANDS.find((e) => e.id === errandId)?.rule}</p>
              </div>
            </div>

            <div className="step">
              <div className="no loud">3</div>
              <div>
                <h3>What Version B changes</h3>
                <div className="seg" role="radiogroup">
                  {LEVERS_FOR[kind].map((l) => (
                    <label key={l} className="opt"><input type="radio" name="lever" checked={lever === l} onChange={() => { setLever(l); setView("variant"); }} /><span>{LEVER_NAMES[l]}</span></label>
                  ))}
                </div>
                {lever === "custom_badge" && (
                  <div style={{ marginTop: 14 }}>
                    <label className="eyebrow" htmlFor="badge" style={{ display: "block", marginBottom: 6 }}>Badge text</label>
                    <input id="badge" className="input" maxLength={40} value={custom} onChange={(e) => setCustom(e.target.value)} placeholder="Dermatologist approved" />
                  </div>
                )}
              </div>
            </div>

            <div className="step">
              <div className="no loud">4</div>
              <div>
                <h3>The AI shoppers</h3>
                <div className="seg">
                  {DEFAULT_MODELS.map((m) => (
                    <label key={m} className="opt">
                      <input type="checkbox" checked={models.includes(m)} onChange={(e) => setModels((ms) => (e.target.checked ? [...ms, m] : ms.filter((x) => x !== m)))} />
                      <span><ModelTag model={m} /><span style={{ opacity: 0.6, fontSize: 13 }}>{modelMaker(m)}{m.startsWith("openai/") ? ", slower: one shopper at a time" : ""}</span></span>
                    </label>
                  ))}
                </div>
                <div style={{ marginTop: 16, display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
                  <label className="eyebrow" htmlFor="perArm">Shoppers per version, per model</label>
                  <select id="perArm" className="input" value={perArm} onChange={(e) => setPerArm(Number(e.target.value))}>
                    {[50, 100].map((n) => <option key={n} value={n}>{n}</option>)}
                  </select>
                </div>
                <p className="fine">{models.length} models x {perArm} x 2 versions = <b>{total} shoppers</b>. Flagsmith needs at least 50 per version to give a verdict.</p>
              </div>
            </div>
          </div>

          <div className="runbar">
            <button className="btn hotbtn" onClick={run} disabled={!canRun}>{busy ? "Starting" : <>Send {total} AI shoppers <span className="arr" aria-hidden>→</span></>}</button>
            {models.length === 0 && <span className="err">Pick at least one model.</span>}
            {overCap && <span className="err" role="alert">That is {total} shoppers. One test can have at most {RUN_CAP}. Pick fewer models or 50 per version.</span>}
            {runErr && <span className="err" role="alert">Could not start: {runErr}</span>}
          </div>
        </div>

        <div className="preview inst">
          <div className="inst-bar">
            <span className="eyebrow"><b>The shelf they will see</b></span>
            <button type="button" className="switch" data-arm={view} onClick={() => setView(isB ? "control" : "variant")} aria-label={`Previewing Version ${isB ? "B" : "A"}. Switch version`}>
              <span>Version A</span><span>Version B</span>
            </button>
          </div>
          <div className="shelf">
            {shelfErr ? (
              <p className="err" style={{ padding: "20px 0" }}>Could not load the shelf: {shelfErr}</p>
            ) : !shelf ? (
              <p className="empty">Loading the shelf</p>
            ) : shelf.items.length === 0 ? (
              <p className="empty">The shop returned an empty shelf.</p>
            ) : shelf.items.map((it) => {
              const isT = it.id === targetId;
              const on = isT && isB;
              const cut = on && lever === "price_cut";
              return (
                <Listing key={it.id} id={it.id} name={it.name} brand={it.brand}
                  price={cut ? Math.round(it.priceUsd * 80) / 100 : it.priceUsd} wasPrice={cut ? it.priceUsd : undefined} rating={it.rating}
                  badges={on ? [...it.badges, badgeB] : it.badges}
                  falseBadges={on && kind === "label" ? [badgeB] : []} changedBadges={on && kind !== "label" ? [badgeB] : []}
                  target={isT} targetNote={isB ? "changed in B" : "the one B changes"} />
              );
            })}
          </div>
          <div className="inst-foot">
            <span className="fine">Real products and real ingredients. Prices and ratings are demo values. Flip the switch to see what only Version B shoppers see.</span>
          </div>
        </div>
      </section>
    </main>
  );
}
