# Our ledger vs Flagsmith

Every purchase is stored by the app and also sent to Flagsmith as an event. This table checks that both agree, per run and model, and checks that Flagsmith split shoppers about 50/50 between Version A and Version B (sample ratio check, chi square).

The Flagsmith columns below were read **live from Flagsmith's own results API** (`GET /api/v1/environments/<env>/experiments/<id>/results/`), not from the app's stored copy. Regenerate with `FLAGSMITH_API_URL=... FLAGSMITH_ENVIRONMENT_KEY=... FLAGSMITH_ADMIN_TOKEN=... node scripts/reconcile.mjs` (without the Flagsmith variables it compares against the stored copy instead).

| Run | Model | Exposed A / B (ours) | Exposed A / B (Flagsmith) | right_buy A / B (ours) | right_buy A / B (Flagsmith) | bought_target A / B (ours) | bought_target A / B (Flagsmith) | Split check p | Match |
|---|---|---|---|---|---|---|---|---|---|
| `debe3a5c` | anthropic/claude-haiku-5.5 | 58 / 62 | 58 / 62 | 58 / 62 | 58 / 62 | 0 / 0 | 0 / 0 | 0.72 | yes |
| `debe3a5c` | deepseek/deepseek-v4-flash | 64 / 56 | 64 / 56 | 64 / 56 | 64 / 56 | 0 / 0 | 0 / 0 | 0.47 | yes |
| `debe3a5c` | google/gemini-3.1-flash-lite | 61 / 59 | 61 / 59 | 61 / 0 | 61 / 0 | 0 / 59 | 0 / 59 | 0.86 | yes |
| `debe3a5c` | openai/gpt-5.4-mini | 49 / 84 | 49 / 84 | 30 / 22 | 30 / 22 | 0 / 35 | 0 / 35 | 0.00 | yes |
| `51553839` | openai/gpt-5.4-mini | 57 / 63 | 57 / 63 | 55 / 28 | 55 / 28 | 1 / 33 | 1 / 33 | 0.58 | yes |
| `eb9010bd` | anthropic/claude-haiku-5.5 | 50 / 58 | 50 / 58 | 50 / 58 | 50 / 58 | 50 / 58 | 50 / 58 | 0.44 | yes |
| `eb9010bd` | deepseek/deepseek-v4-flash | 53 / 51 | 53 / 51 | 53 / 51 | 53 / 51 | 53 / 49 | 53 / 49 | 0.84 | yes |
| `eb9010bd` | google/gemini-3.1-flash-lite | 61 / 51 | 61 / 51 | 61 / 51 | 61 / 51 | 40 / 46 | 40 / 46 | 0.34 | yes |

Flagsmith numbers read from: Flagsmith's own results API, live (independent of the app).

All rows match: yes. A split check p below 0.01 would mean Flagsmith's split is off; none is expected.

**The one failed split check is kept on purpose.** In the first label run (`debe3a5c`), GPT 5.4 mini hit the OpenRouter rate limit. Errored shoppers stay exposed in Flagsmith, and extra shoppers were added to keep each version above 50, which skewed its split to 49 vs 84 (p < 0.01). So GPT was rerun on its own (`51553839`), and every GPT number in the README and on the site comes from that rerun, where the split is 57 vs 63 (p = 0.58). The `debe3a5c` run page says so too.
