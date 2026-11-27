# Fineprint plan

Deadline: Sun Nov 29 2026, 15:30 Lagos (14:30 UTC). Target: live and recorded by Sun 10:00 Lagos.

## Stack

- Next.js (TypeScript) app on Railway: shop, lab, proof pages and the storefront API.
- Shopper runner: Node worker in the same repo, calls OpenRouter models with tools that hit the storefront API.
- Flagsmith: self hosted Docker image on Railway (API, task processor, Postgres), experimentation enabled, events stored in its Postgres.
- Server side Flagsmith Node SDK (`@flagsmith/nodejs` 9.1+) in the storefront: `getExperimentFlag` per visitor, `trackEvent` per purchase.
- Lab talks to the Flagsmith admin API to create the flag, metric and experiment per run, start it, refresh and read results, and ship.

## Phases and the check that proves each

| # | Phase | Done when |
|---|---|---|
| 0 | Spikes: (a) Flagsmith experiment pipeline via API, (b) false label effect per model | (a) results JSON read back from local Flagsmith; (b) a difference between at least two models on 50 shoppers each, written in docs/spikes |
| 1 | Catalogue + ingredient classifier | `vitest` passes; catalog.json with real products and source links |
| 2 | Storefront API, flag driven | A request with identity X gets the version Flagsmith assigned; purchase sends events (seen in Flagsmith) |
| 3 | Shopper runner | 200 shoppers across 2 models finish; transcripts stored; events in Flagsmith |
| 4 | Lab page + live shelf + verdict | Run from the browser ends on Flagsmith's verdict on screen |
| 5 | Ship + rerun | Ship flips the flag; rerun shows every shopper sees the winner |
| 6 | MCP endpoint for outside agents | Claude Code pointed at the URL shops and appears as an identity |
| 7 | Bring your own product | Pasted product page joins the shelf and gets a seller test |
| 8 | Deploy: Flagsmith + app on Railway | Live URLs, a run on production ends on a verdict |
| 9 | Design pass, proof page, README | Screens checked dark and light; README judge path works cold |
| 10 | Audit, demo video, submission | release readiness audit fixed; video uploaded; form submitted |

## Risks

| Risk | Status |
|---|---|
| Experimentation API shapes undocumented (warehouse, results JSON, end experiment) | needs a spike (running) |
| Models never believe the false label, no difference | needs a spike (waiting on OpenRouter key; OpenAI key has no credits) |
| Results need 50 per arm and refresh has a 5 minute cooldown | known: precomputed runs on screen first; judge run shows a live count, verdict on refresh |
| Cost of hundreds of model sessions | known: small models for volume, budget about $20, cap per run |
| Open Beauty Facts rate limits | known: catalogue built once and committed |
| Self hosted Flagsmith on Railway | known: Docker image; deploy early (phase 8 starts in parallel after phase 2) |
| A flag can be in one experiment only and cannot restart | known: new flag per run, named by run id |
