"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { getRun, listRuns } from "./api";
import { chanceLabel, doneOf, failedOf, fmtDate, STATUS_LINE, verdictWords } from "./format";
import ModelTag from "./ModelTag";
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
      <section className="wrap page-h">
        <span className="eyebrow">Proof</span>
        <h1 className="h-page loud">Every run, kept<span className="hot">.</span></h1>
        <p className="lede">Newest first. Runs that failed or showed no effect stay here too. Each one links to its raw data, including Flagsmith&rsquo;s results exactly as returned.</p>
      </section>
      <section className="wrap" style={{ paddingBottom: 96 }}>
        <div className="ledger">
          {err ? <p className="err" style={{ padding: "20px 0" }}>Could not load runs: {err}</p>
            : !runs ? <p className="empty">Loading runs</p>
            : runs.length === 0 ? <p className="empty">No runs yet. <Link href="/lab">Run the first one</Link>.</p>
            : runs.map((r) => {
                const d = details[r.id];
                return (
                  <article key={r.id} className="led-run">
                    <div>
                      <span className="eyebrow">{fmtDate(r.createdAt)}</span>
                      <h3 className="loud"><Link href={`/runs/${r.id}`}>{r.test.kind === "label" ? "Badge or truth" : "What wins an AI buyer"}</Link></h3>
                      <p className="fine">
                        {r.source === "seed" ? "Seed run" : r.source === "outside" ? "Outside visitors" : "Live run"}<br />
                        <span className={r.status === "failed" ? "hot" : ""}>{STATUS_LINE[r.status]}</span><br />
                        <Link href={`/runs/${r.id}`}>Open</Link> · <a href={`/api/runs/${r.id}`}>Flagsmith data</a>
                      </p>
                    </div>
                    <div>
                      {r.error && <p className="err" style={{ marginBottom: 8 }}>{r.error}</p>}
                      {r.models.map((m) => {
                        const res = d?.results.find((x) => x.model === m);
                        const w = verdictWords(res);
                        const fl = res ? failedOf(res.counts.control) + failedOf(res.counts.variant) : 0;
                        return (
                          <div key={m} className="led-m">
                            <ModelTag model={m} />
                            <span>{res ? <>B bought the target <b>{res.counts.variant.target}/{doneOf(res.counts.variant)}</b>, A <b>{res.counts.control.target}/{doneOf(res.counts.control)}</b>{fl ? `, ${fl} did not finish` : ""}</> : d ? "No result" : "Loading"}</span>
                            <span className="muted">{w.chance ? <>{chanceLabel(r.test.kind, res)}: <b style={{ color: "var(--ink)" }}>{w.chance}</b></> : "Flagsmith: not computed yet"}</span>
                          </div>
                        );
                      })}
                    </div>
                  </article>
                );
              })}
        </div>
      </section>
    </main>
  );
}
