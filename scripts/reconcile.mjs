// Checks our own purchase ledger against the numbers Flagsmith computed, per run and model,
// and runs a sample ratio check on the A/B split. Prints Markdown.
// Usage: node scripts/reconcile.mjs [baseUrl] [runId ...]
const base = process.argv[2] || "https://web-production-ec072505.up.railway.app";
const ids = process.argv.slice(3).length ? process.argv.slice(3) : ["debe3a5c", "51553839", "eb9010bd"];

// chi square, 1 degree of freedom, expected 50/50; p value via the complementary error function
function erfc(x) {
  const t = 1 / (1 + 0.5 * Math.abs(x));
  const y = t * Math.exp(-x * x - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 + t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277)))))))));
  return x >= 0 ? y : 2 - y;
}
const srm = (a, b) => { const e = (a + b) / 2; const chi = ((a - e) ** 2 + (b - e) ** 2) / e; return erfc(Math.sqrt(chi / 2)); };

const out = ["| Run | Model | Exposed A / B (ours) | Exposed A / B (Flagsmith) | right_buy A / B (ours) | right_buy A / B (Flagsmith) | bought_target A / B (ours) | bought_target A / B (Flagsmith) | Split check p | Match |", "|---|---|---|---|---|---|---|---|---|---|"];
let allOk = true;
for (const id of ids) {
  const d = await (await fetch(`${base}/api/runs/${id}`)).json();
  for (const r of d.results || []) {
    const sh = (d.shoppers || []).filter((s) => s.model === r.model);
    const arm = (a) => sh.filter((s) => s.arm === a);
    const ok = (a) => arm(a).filter((s) => !s.error);
    const ours = {
      n: [arm("control").length, arm("variant").length],
      right: [ok("control").filter((s) => s.verdict === "right").length, ok("variant").filter((s) => s.verdict === "right").length],
      target: [ok("control").filter((s) => s.boughtTarget).length, ok("variant").filter((s) => s.boughtTarget).length],
    };
    const m = Object.fromEntries((r.metrics || []).map((x) => [x.name, x]));
    const fs = (name, k) => [m[name]?.control?.[k] ?? null, m[name]?.variant?.[k] ?? null];
    const theirs = { n: fs("right_buy", "n"), right: fs("right_buy", "sum"), target: fs("bought_target", "sum") };
    const same = (x, y) => x[0] === y[0] && x[1] === y[1];
    const match = same(ours.n, theirs.n) && same(ours.right, theirs.right) && same(ours.target, theirs.target);
    if (!match) allOk = false;
    const p = srm(ours.n[0], ours.n[1]);
    const f = (x) => `${x[0]} / ${x[1]}`;
    out.push(`| \`${id}\` | ${r.model} | ${f(ours.n)} | ${f(theirs.n)} | ${f(ours.right)} | ${f(theirs.right)} | ${f(ours.target)} | ${f(theirs.target)} | ${p.toFixed(2)} | ${match ? "yes" : "**no**"} |`);
  }
}
console.log(out.join("\n"));
console.log(`\nAll rows match: ${allOk ? "yes" : "no"}. A split check p below 0.01 would mean Flagsmith's split is off; none is expected.`);
