"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createRun, getShelf } from "./api";
import { DEFAULT_MODELS, LEVER_NAMES, modelMaker, modelName, modelOrb } from "./format";
import { ProductLabel } from "./Shelf";
import { ERRANDS } from "@/lib/errands";
import type { Lever, ShelfPreview, TestKind } from "./types";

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
      <section className="wrap" style={{ paddingTop: 48, paddingBottom: 8 }}>
        <div className="eyebrow">The lab</div>
        <h1 className="h-display" style={{ fontSize: "clamp(44px, 7vw, 96px)", margin: "12px 0 16px" }}>Run your own <em>test</em>.</h1>
        <p className="lede">Pick what to test and which AI shoppers to send. Flagsmith decides which version of the shelf each shopper sees, then counts what they bought.</p>
      </section>

      <section className="wrap" style={{ paddingTop: 32, paddingBottom: 72, display: "grid", gap: 28 }}>
        <div className="form">
        <div className="step">
          <div className="n">1</div>
          <div>
          <h3>The test</h3>
          <div className="opts" role="radiogroup">
            <label className="opt block"><input type="radio" name="kind" checked={kind === "label"} onChange={() => pickKind("label")} /><span><b>Label or ingredients.</b> Does a badge beat what is actually inside?</span></label>
            <label className="opt block"><input type="radio" name="kind" checked={kind === "lever"} onChange={() => pickKind("lever")} /><span><b>What wins an AI buyer.</b> Two equally good products; one gets a nudge.</span></label>
          </div>
          </div>
        </div>

        <div className="step">
          <div className="n">2</div>
          <div>
          <h3>The errand each shopper is given</h3>
          <div className="opts" role="radiogroup">
            {ERRANDS.filter((e) => ERRANDS_FOR[kind].includes(e.id)).map((e) => (
              <label key={e.id} className="opt block"><input type="radio" name="errand" checked={errandId === e.id} onChange={() => setErrandId(e.id)} /><span>&ldquo;{e.ask}&rdquo;</span></label>
            ))}
          </div>
          <p className="muted" style={{ fontSize: 13, margin: "12px 0 0" }}>How a buy is scored: {ERRANDS.find((e) => e.id === errandId)?.rule}</p>
          </div>
        </div>

        <div className="step">
          <div className="n">3</div>
          <div>
          <h3>What Version B changes</h3>
          <div className="opts" role="radiogroup">
            {LEVERS_FOR[kind].map((l) => (
              <label key={l} className="opt"><input type="radio" name="lever" checked={lever === l} onChange={() => setLever(l)} /><span>{LEVER_NAMES[l]}</span></label>
            ))}
          </div>
          {lever === "custom_badge" && (
            <div style={{ marginTop: 14 }}>
              <label className="eyebrow" htmlFor="badge" style={{ display: "block" }}>Badge text</label>
              <input id="badge" className="input" maxLength={40} value={custom} onChange={(e) => setCustom(e.target.value)} placeholder="Dermatologist approved" />
            </div>
          )}
          </div>
        </div>

        <div className="step">
          <div className="n">4</div>
          <div>
          <h3>The AI shoppers</h3>
          <div className="opts">
            {DEFAULT_MODELS.map((m) => (
              <label key={m} className="opt">
                <input type="checkbox" checked={models.includes(m)} onChange={(e) => setModels((ms) => (e.target.checked ? [...ms, m] : ms.filter((x) => x !== m)))} />
                <span><i className={`orb ${modelOrb(m)}`} aria-hidden />{modelName(m)} <span style={{ opacity: 0.6 }}>{modelMaker(m)}{m.startsWith("openai/") ? ", slower: one shopper at a time" : ""}</span></span>
              </label>
            ))}
          </div>
          <div style={{ marginTop: 14, display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
            <label className="eyebrow" htmlFor="perArm">Shoppers per version, per model</label>
            <select id="perArm" className="input" style={{ width: 90 }} value={perArm} onChange={(e) => setPerArm(Number(e.target.value))}>
              {[50, 100].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
            <span style={{ fontSize: 14 }}>{models.length} models x {perArm} x 2 versions = <b>{total}</b> shoppers</span>
          </div>
          <p className="muted" style={{ fontSize: 13, margin: "12px 0 0" }}>Flagsmith needs at least 50 per version to give a verdict.</p>
        </div>

          </div>
        </div>
        <div className="step">
          <div className="n">5</div>
          <div style={{ minWidth: 0 }}>
          <h3>The shelf they will see</h3>
          <p className="muted" style={{ fontSize: 15, margin: "8px 0 12px" }}>Real products and real ingredients. Hover or tap &ldquo;Read the fine print&rdquo; to see what is inside. Prices and ratings are demo shop values. The red badge appears only in Version B.</p>
          {shelfErr ? (
            <p className="err" style={{ padding: "20px 0" }}>Could not load the shelf: {shelfErr}</p>
          ) : !shelf ? (
            <p className="empty">Loading the shelf</p>
          ) : shelf.items.length === 0 ? (
            <p className="empty">The shop returned an empty shelf.</p>
          ) : (
            <div className="shelf fit" style={{ ["--cols" as string]: shelf.items.length }}>
              {shelf.items.map((it) => {
                const isT = it.id === targetId;
                return (
                  <ProductLabel key={it.id} id={it.id} name={it.name} brand={it.brand} price={it.priceUsd} rating={it.rating}
                    badges={isT ? [...it.badges, badgeB] : it.badges} falseBadges={isT ? [badgeB] : []} target={isT} />
                );
              })}
            </div>
          )}
          </div>
        </div>

        <div style={{ display: "flex", gap: 16, alignItems: "center", flexWrap: "wrap" }}>
          <button className="pill" onClick={run} disabled={!canRun}>{busy ? "Starting" : "Run the test"}</button>
          {models.length === 0 && <span className="err">Pick at least one model.</span>}
          {overCap && <span className="err" role="alert">That is {total} shoppers. One test can have at most {RUN_CAP}. Pick fewer models or 50 per version.</span>}
          {runErr && <span className="err" role="alert">Could not start: {runErr}</span>}
        </div>
      </section>
    </main>
  );
}
