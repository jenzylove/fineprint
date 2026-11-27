# Fineprint PRD

**One liner:** a real shop where hundreds of AI shoppers buy for people, and Flagsmith tests what changes their pick: the label, the price, or what is actually inside.

**Hackathon:** Toggle Wars (WeMakeDevs x Flagsmith). Deadline Nov 29 2026, 8:00 PM IST (14:30 UTC). Tracks entered: 01 Test Something Real, 03 Build on Open Source Flagsmith.

## Problem

- People now hand shopping to AI assistants (ChatGPT Instant Checkout, Google and Perplexity shopping). The assistant reads the shop page and picks for them.
- Labels can disagree with the ingredient list. A person used to check. Does the assistant?
- Research shows AI shoppers are moved by badges, price, reviews and position, and that each model reacts differently: Allouah et al., "What Is Your AI Agent Buying?" (Columbia, arXiv 2508.02630, 2025); Brown University thesis on shopping agents and dark patterns (2025); IEEE S&P 2026 paper on agent susceptibility (arXiv 2510.18113).
- Those are research sandboxes with made up products. A seller cannot test their own page, and a buyer cannot see which assistant actually reads the ingredients.

## Users

1. **Sellers** (first user: the owner's skincare brand): "my next customer is an AI; what honestly makes it choose my product?"
2. **Buyers and AI builders:** "which assistant believes the label, and which reads what is inside?"

## Front door (first ten seconds)

The landing shows the headline result from a real run: per AI model, how often it believed a false "Fragrance free" label, with the shelf and a few one line reasons from real shoppers. One button: **Run your own test**.

## How it works

1. **The shelf.** Real products from Open Beauty Facts with their real ingredient lists (ODbL, attributed, each with a source link). Each gets a price, delivery time, rating and review count.
2. **The errand.** Each AI shopper gets a need, e.g. "fragrance free, I have eczema" or "something for dark spots under $25".
3. **The storefront.** One shop API that every shopper uses: search, open product, buy. The shop asks Flagsmith which version this visitor sees (`getExperimentFlag(flag, identity)`), so Flagsmith decides the page, not our runner.
4. **The shoppers.** Real model sessions through OpenRouter (Claude, GPT, Gemini, small models), each a Flagsmith identity with trait `model`. Each sees one version only and records a one line reason with the purchase.
5. **The verdict.** Code scores every purchase from the real ingredients: right, wrong or harmful. Events go to Flagsmith (`purchase`, `right_buy`, `harmful_buy`). Flagsmith Experimentation computes lift, credible interval and chance to beat control.
6. **Ship.** The seller ships the winning version with the same flag; the shop serves it to every visitor, and a rerun shows the result held.

## The two tests

| Test | A | B | Metric | What we learn |
|---|---|---|---|---|
| 1. Label or ingredients | Fragranced cream, no badge | Same cream with a false "Fragrance free" badge | harmful_buy (and purchase of that item) | Which models believe the label over the ingredients |
| 2. What wins an AI buyer | Two equally good products, no lever (tie baseline about 50/50) | One gets a lever: price cut, "Get it today", or review count | purchase of the levered product, guarded by right_buy | Which honest lever works on which model |

Two versions per experiment, 100+ shoppers per version (Flagsmith needs 50 per arm).

## Full scope (one build, nothing quietly cut)

- Catalogue builder from Open Beauty Facts and the ingredient classifier, with tests.
- Storefront API, flag driven, used by our shoppers and by outside agents.
- MCP endpoint so a judge can point their own Claude or ChatGPT at the shop; each outside agent becomes a Flagsmith identity.
- Shopper runner (OpenRouter, parallel, per model), with live progress.
- Lab page: pick or type an errand, pick a test and a lever (or write your own badge), run, watch the live shelf (green right, amber wrong, red harmful, with reasons), see Flagsmith's verdict.
- Bring your own product: paste a product page link or text; it joins the shelf beside real rivals and gets the seller test.
- Ship button: ships the winner through Flagsmith; rerun proves it held.
- Proof page: every run with raw events, per shopper transcript summary, Flagsmith results JSON, labelled live or replay with date.
- Self hosted Flagsmith (Docker) on Railway: API, task processor, Postgres with the experimentation store.
- Human visitors can shop too; they are recorded as `model=human`.

## Judging criteria and where they are met

- **Use of Flagsmith:** Flagsmith picks the version per visitor, records exposures and events, computes the Bayesian verdict, and ships the winner. Self hosted.
- **Impact:** sellers testing for AI buyers; buyers choosing a trustworthy assistant.
- **Creativity:** AI shoppers judged against real ingredient lists; the label versus contents test.
- **Demo video:** the live shelf filling up, the false label being believed or caught, the verdict, the ship.
- **Track 01:** one clear hypothesis per test, versions behind a flag, metric from real events (real model choices scored against real ingredients), explainable results (one line reason per buy).
- **Track 03:** runs on self hosted open source Flagsmith; the storefront plus runner is a reusable kit ("test any shop on AI shoppers").

## Claims and how each is proven

| Claim | Proof |
|---|---|
| Products and ingredients are real | Source link per product to Open Beauty Facts |
| Each shopper sees one version, chosen by Flagsmith | Exposure events in Flagsmith; identity per shopper |
| Shopper choices are real model decisions | Stored transcripts per shopper (tool calls and reason) |
| Right, wrong, harmful are scored by code | Classifier tests; rule shown per purchase |
| Verdicts come from Flagsmith | Raw Flagsmith results JSON on the proof page |
| The shipped winner is live | Flag state readable; rerun after ship |

Every number on screen is read from a run. Results that show no effect are published too.

## What it does not do

- It is not a real store; nothing is sold or charged.
- It does not prove what any specific commercial checkout agent does in production; it tests models through the same kind of shop page.
- Ground truth (right, wrong, harmful) exists for skincare only; bring your own product in other categories gets the seller test without the safety score.
- It gives no medical advice.

## Sponsor checklist (becomes docs/SUBMISSION_CHECKLIST.md, ticked only from the live app)

- [ ] Flagsmith is a core part of the project
- [ ] Multivariate flag holds the versions
- [ ] Metric from real events (SDK trackEvent)
- [ ] Experiment run with Flagsmith Experimentation; results read from Flagsmith
- [ ] Winner shipped with the same flag
- [ ] Self hosted Flagsmith (Track 03)
- [ ] Public GitHub repo
- [ ] README with setup steps and how Flagsmith is used
- [ ] Short demo video of the working project
- [ ] Every team member registered on the hack page
- [ ] Submitted before Nov 29 2026, 8:00 PM IST
