"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { getRun, listRuns } from "./api";
import { chanceLabel, doneOf, failedOf, fmtDate, modelName, STATUS_LINE, verdictWords } from "./format";
import type { RunDetail, RunSummary } from "./types";

export default function ProofView() {
  const [runs, setRuns] = useState<RunSummary[] | null>(null);
  const [details, setDetails] = useState<Record<string, RunDetail>>({});
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    listRuns()
      .then((rs) => {
        const sorted = [...rs].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        setRuns(sorted);
        sorted.slice(0, 30).forEach((r) => getRun(r.id).then((d) => setDetails((x) => ({ ...x, [r.id]: d }))).catch(() => {}));
      })
      .catch((e) => setErr(String(e.message || e)));
  }, []);

  return (
    <main>
      <section className="wrap" style={{ paddingTop: 48, paddingBottom: 24 }}>
        <div className="eyebrow">Proof</div>
        <h1 style={{ fontSize: "clamp(44px, 7vw, 88px)", margin: "10px 0 16px" }}>Every <em className="it red">run</em>, kept.</h1>
        <p className="lede">Newest first. Results that show no effect stay here too. Each run links to its raw data, including Flagsmith&rsquo;s results exactly as returned.</p>
      </section>
      <section className="wrap" style={{ paddingBottom: 64 }}>
        <hr className="bar thin" />
        {err ? <p className="err" style={{ padding: "20px 0" }}>Could not load runs: {err}</p>
          : !runs ? <p className="empty">Loading runs</p>
          : runs.length === 0 ? <p className="empty">No runs yet. <Link href="/lab">Run the first one</Link>.</p>
          : runs.map((r) => {
              const d = details[r.id];
              return (
                <article key={r.id} style={{ borderBottom: "1px solid var(--rule)", padding: "18px 0", display: "grid", gap: 8 }}>
                  <div className="eyebrow">{fmtDate(r.createdAt)} · {r.source === "seed" ? "seed" : r.source === "outside" ? "outside visitors" : "live"} · {STATUS_LINE[r.status]}</div>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", alignItems: "baseline" }}>
                    <h3 style={{ fontSize: 28 }}><Link href={`/runs/${r.id}`} style={{ textDecoration: "none" }}>{r.test.kind === "label" ? "Label or ingredients" : "What wins an AI buyer"}</Link></h3>
                    <span className="mono" style={{ fontSize: 12 }}><Link href={`/runs/${r.id}`}>Open</Link> · <a href={`/api/runs/${r.id}`}>Raw JSON</a></span>
                  </div>
                  {r.error && <p className="err" style={{ margin: 0 }}>{r.error}</p>}
                  <div style={{ display: "grid", gap: 0 }}>
                    {r.models.map((m) => {
                      const res = d?.results.find((x) => x.model === m);
                      const w = verdictWords(res);
                      const fl = res ? failedOf(res.counts.control) + failedOf(res.counts.variant) : 0;
                      return (
                        <div key={m} className="mono" style={{ fontSize: 12, display: "grid", gridTemplateColumns: "minmax(140px, 1.2fr) 1fr 1fr", gap: 8, padding: "5px 0", borderTop: "1px solid var(--rule)" }}>
                          <span>{modelName(m)}</span>
                          <span>{res ? `B bought target ${res.counts.variant.target}/${doneOf(res.counts.variant)}, A ${res.counts.control.target}/${doneOf(res.counts.control)}${fl ? `, ${fl} did not finish` : ""}` : d ? "No result" : "Loading"}</span>
                          <span>{w.chance ? `${chanceLabel(r.test.kind, res)}: ${w.chance}` : "Flagsmith: not computed yet"}</span>
                        </div>
                      );
                    })}
                  </div>
                </article>
              );
            })}
      </section>
    </main>
  );
}
