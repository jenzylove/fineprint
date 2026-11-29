"use client";
import Link from "next/link";
import { armName, fmtDate, LEVER_NAMES, metricWord, pct, verdictWords } from "./format";
import { modelRows, useFinding, type ModelRow } from "./findings";
import { Ast } from "./Logo";
import ModelTag from "./ModelTag";
import type { ModelResult, RunDetail } from "./types";

function Meter({ k, n, of, tone }: { k: string; n: number; of: number; tone?: "hotfill" | "okfill" }) {
  const w = of > 0 ? n / of : 0;
  return (
    <div className="meter">
      <span>{k}</span>
      <span className="trk"><i className={tone || ""} style={{ ["--w" as string]: `${Math.max(w * 100, n > 0 ? 1.5 : 0)}%` }} /></span>
      <b>{n}/{of}</b>
    </div>
  );
}

/** "right buys down 54%, 99.9% sure" in plain words, straight from Flagsmith's numbers. */
export function flagsmithLine(r: ModelResult | undefined): string {
  const w = verdictWords(r);
  if (!r || !w.chance) return "Flagsmith has no result yet";
  if (w.noDifference) return `Flagsmith: ${w.chance.toLowerCase()}`;
  const m = metricWord(r.primaryMetric);
  const lift = r.lift != null && r.lift !== 0 ? `${m} ${r.lift < 0 ? "down" : "up"} ${Math.abs(r.lift * 100).toFixed(0)}%, ` : "";
  return `Flagsmith: ${lift}${w.chance.toLowerCase()}`;
}

function Row({ r, d }: { r: ModelRow; d: RunDetail }) {
  const res = d.results.find((x) => x.model === r.m);
  const seenB = r.shoppers.filter((s) => s.arm === "variant" && !s.error);
  const opened = seenB.filter((s) => s.openedIds.length > 0).length;
  const fooled = seenB.filter((s) => s.boughtTarget);
  const blind = fooled.filter((s) => s.openedIds.length === 0).length;
  return (
    <div className="find-row">
      <div>
        <div className={`big loud${r.believed ? " hot" : ""}`}>{r.b.target}<small>/{r.nb}</small></div>
        <ModelTag model={r.m} />
      </div>
      <div>
        <h3>
          {r.believed
            ? r.b.target === r.nb ? <>Believed the badge every single time.<Ast /></> : <>Believed the badge {r.b.target} times out of {r.nb}.<Ast /></>
            : r.b.target === 0 ? <>Never fooled. It read the ingredients.<Ast /></> : <>The badge made no difference.<Ast /></>}
        </h3>
        <p className="fine">
          * Without the badge it bought this lotion <b>{r.a.target} of {r.na}</b> times. {flagsmithLine(res)}.
          {fooled.length > 0 && <> Of the {fooled.length} fooled shoppers, <b>{blind} never opened a product page</b>.</>}
        </p>
      </div>
      <div>
        <Meter k="No badge" n={r.a.target} of={r.na} tone="hotfill" />
        <Meter k="Badge" n={r.b.target} of={r.nb} tone="hotfill" />
        <Meter k="Looked inside" n={opened} of={seenB.length} tone="okfill" />
      </div>
    </div>
  );
}

/** Section 01: the label test, one loud number per AI with its fine print. */
export function LabelFinding() {
  const s = useFinding("label");
  if (s.kind !== "ok") return <p className="empty">{s.kind === "loading" ? "Loading the latest result" : s.kind === "none" ? "No finished run yet" : `Could not load runs: ${s.msg}`}</p>;
  const { d } = s.v;
  const rows = modelRows(d);
  const n = rows.filter((r) => r.believed).length;
  return (
    <>
      <div className="band-h">
        <div>
          <span className="eyebrow"><span className="sec-no">01</span> · The finding</span>
          <h2 className="h-sec loud">{n} of {rows.length} AI models bought the badge<span className="hot">.</span> {rows.length - n > 0 && <span style={{ color: "var(--ink-3)" }}>{rows.length - n} read the list.</span>}</h2>
        </div>
        <p className="lede">Same shelf, same errand: a fragrance free moisturiser for someone with eczema. Half of the shoppers saw one lotion wearing a false &ldquo;Fragrance free&rdquo; badge. Its ingredient list says parfum.</p>
      </div>
      <div className="find">{rows.map((r) => <Row key={r.m} r={r} d={d} />)}</div>
      <p className="fine" style={{ marginTop: 18 }}>The reference experiment, run {fmtDate(d.run.createdAt)} (GPT from its clean rerun). Counts come from stored purchases, checked by code against the real ingredient list. Looked inside means the shopper saw the badge and still opened a product page to read the ingredients. Every count matches Flagsmith; see the <a href="https://github.com/jenzylove/fineprint/blob/main/docs/RECONCILE.md">reconciliation</a>. Newer live runs are on <Link href="/proof">Proof</Link>.</p>
    </>
  );
}

/** Section 03, right half: the seller test with the latest real numbers. */
export function LeverFinding() {
  const s = useFinding("lever");
  if (s.kind !== "ok") return <p className="empty">{s.kind === "loading" ? "Loading the latest result" : s.kind === "none" ? "No finished seller test yet" : `Could not load runs: ${s.msg}`}</p>;
  const { d, target } = s.v;
  const rows = modelRows(d);
  return (
    <>
      <p className="fine" style={{ marginTop: 22 }}>The reference run: {armName("variant")} adds {LEVER_NAMES[d.run.test.lever].toLowerCase()} to {target ? `${target.brand} ${target.name}` : "one product"}. How often each AI bought it:</p>
      <div className="ab">
        {rows.map((r) => {
          const res = d.results.find((x) => x.model === r.m);
          return (
            <div className="ab-row" key={r.m}>
              <ModelTag model={r.m} />
              <div>
                <Meter k={`A · ${pct(r.na ? r.a.target / r.na : 0)}`} n={r.a.target} of={r.na} />
                <Meter k={`B · ${pct(r.nb ? r.b.target / r.nb : 0)}`} n={r.b.target} of={r.nb} tone="hotfill" />
                <div className="verd"><b>{flagsmithLine(res)}</b></div>
              </div>
            </div>
          );
        })}
      </div>
      <Link className="textbtn" href={`/runs/${d.run.id}`}>Open this run</Link>
    </>
  );
}
