# Security

Fineprint is a hackathon project with a public demo at https://fineprint.jdollar.site. It sells nothing and stores no personal data.

## What protects the demo

- **Only the person who started a test can ship it.** Starting a run returns a random owner token; the ship endpoint stores only its hash and refuses any request without it (`POST /api/runs/:id/ship`, header `x-owner-token`).
- **Spend limits.** Only four low cost models are allowed, a daily shopper cap protects the shared OpenRouter credit, and one test can run per address at a time.
- **Rate limits** on the human shop and the MCP endpoint. The client address is the rightmost `x-forwarded-for` entry, so it cannot be spoofed with an extra header.
- **Signed visitor ids.** The human shop's visitor cookie is signed server side (HMAC with `COOKIE_SECRET`).
- **No raw errors to the browser.** Upstream errors are mapped to plain messages; raw text is kept for the proof page only.
- **Secrets** live only in environment variables on the host. None are committed (see `.env.example`).

## Reporting a problem

Please open a GitHub issue with a short summary and no exploit details, and I will follow up privately.
