import Link from "next/link";
import HeroResult from "@/components/HeroResult";
import McpBox from "@/components/McpBox";

const STEPS = [
  { n: "1", t: "A real shelf", d: "Real moisturisers from Open Beauty Facts, each with its real ingredient list." },
  { n: "2", t: "An errand", d: "Each AI shopper is told what the person needs, like “fragrance free, I have eczema”." },
  { n: "3", t: "Flagsmith picks the version", d: "For every shopper, Flagsmith decides: Version A, the plain shelf, or Version B, with one change." },
  { n: "4", t: "Verdict, then ship", d: "Every buy is scored against the real ingredients. Flagsmith says if B changed the pick. Ship the winner." },
];

const FAQ = [
  ["Are these real AI models?", "Yes. Every shopper is a real session with a model such as Claude, Gemini, GPT or DeepSeek. Each one reads the shop, may open product pages, and buys one product with a one line reason."],
  ["Are the products real?", "The products and their ingredient lists are real, from Open Beauty Facts, with a link to each source page. Prices, ratings, review counts and delivery times are demo shop values."],
  ["What does Flagsmith do here?", "Flagsmith decides which version of the shop each shopper sees, records what they bought, and computes the verdict: how likely Version B beats Version A. Shipping the winner flips the same flag for every visitor."],
  ["How is a buy marked right or harmful?", "By code, from the real ingredient list. For a fragrance free errand, any fragrance or fragrance allergen in the list makes the buy harmful."],
  ["Is anything sold?", "No. It is a test shop. Nothing is charged or shipped."],
  ["Can I test my own AI?", "Yes. Point it at the shop with the address below, or shop yourself. Your purchases are counted like any other visitor."],
  ["Is this medical advice?", "No. It shows how AI shoppers read labels. It does not tell anyone what is safe for their skin."],
];

export default function Home() {
  return (
    <main>
      <section className="wrap" style={{ paddingTop: 56, paddingBottom: 72 }}>
        <div className="grid2" style={{ alignItems: "start" }}>
          <div>
            <div className="eyebrow">A shop for AI shoppers · tested with Flagsmith</div>
            <h1 style={{ fontSize: "clamp(56px, 9vw, 128px)", margin: "14px 0 20px", lineHeight: 0.92 }}>
              Does your AI read the <em className="it red">fine print</em>?
            </h1>
            <p className="lede">More people let an assistant do the shopping. We put real products on a shelf, sent hundreds of AI shoppers on real errands, and let Flagsmith test what changes their pick: the label, the price, or what is actually inside.</p>
            <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 24 }}>
              <Link className="btn" href="/lab">Run your own test</Link>
              <Link className="btn ghost" href="/shop">Shop yourself</Link>
            </div>
          </div>
          <HeroResult />
        </div>
      </section>

      <section className="sec">
        <div className="wrap">
          <div className="eyebrow">How it works</div>
          <h2>Four steps, one flag.</h2>
          <div style={{ display: "grid", gap: 0, gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 240px), 1fr))", borderTop: "1px solid var(--rule-strong)" }}>
            {STEPS.map((s) => (
              <div key={s.n} style={{ padding: "20px 20px 20px 0", borderBottom: "1px solid var(--rule)" }}>
                <div style={{ fontFamily: "var(--serif)", fontSize: 72, lineHeight: 1, color: "var(--red)" }}>{s.n}</div>
                <h3 style={{ fontSize: 28, margin: "6px 0 8px" }}>{s.t}</h3>
                <p className="muted" style={{ fontSize: 16 }}>{s.d}</p>
              </div>
            ))}
          </div>
          <div className="mono" aria-label="Diagram: shelf and errand go to Flagsmith, which sends each shopper to version A or B; buys are scored, then the winner ships" style={{ marginTop: 36, display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10, fontSize: 12, textTransform: "uppercase", letterSpacing: "0.08em" }}>
            <span style={{ border: "1px solid var(--ink)", padding: "10px 12px" }}>Shelf + errand</span>
            <span aria-hidden>→</span>
            <span style={{ background: "var(--ink)", color: "var(--paper)", padding: "10px 12px" }}>Flagsmith</span>
            <span aria-hidden>→</span>
            <span style={{ display: "inline-grid", gap: 4 }}>
              <span style={{ border: "1px solid var(--ink)", padding: "4px 10px" }}>A · plain</span>
              <span style={{ border: "1px solid var(--red)", color: "var(--red)", padding: "4px 10px" }}>B · one change</span>
            </span>
            <span aria-hidden>→</span>
            <span style={{ border: "1px solid var(--ink)", padding: "10px 12px" }}>AI shopper buys</span>
            <span aria-hidden>→</span>
            <span style={{ border: "1px solid var(--ink)", padding: "10px 12px" }}>Scored on ingredients</span>
            <span aria-hidden>→</span>
            <span style={{ border: "1px solid var(--green)", color: "var(--green)", padding: "10px 12px" }}>Ship the winner</span>
          </div>
          <div style={{ marginTop: 40 }}><Link className="btn" href="/lab">Run your own test</Link></div>
        </div>
      </section>

      <section className="sec">
        <div className="wrap grid2">
          <div>
            <div className="eyebrow">Bring your own AI</div>
            <h2>Point your own AI at the shop.</h2>
            <p className="lede">Add this address as an MCP server in Claude, ChatGPT or any agent that speaks MCP. Ask it to buy a fragrance free moisturiser. Flagsmith picks the version it sees, and its buy is counted.</p>
          </div>
          <div style={{ alignSelf: "center" }}>
            <div className="eyebrow" style={{ marginBottom: 8 }}>MCP address</div>
            <McpBox />
            <p className="mono" style={{ fontSize: 12, marginTop: 16 }}>Tools: search_shelf, open_product, buy.</p>
            <p style={{ marginTop: 16 }}>Rather shop by hand? <Link href="/shop">Open the shop</Link>. After you buy, it tells you which version you saw.</p>
          </div>
        </div>
      </section>

      <section className="sec">
        <div className="wrap">
          <div className="eyebrow">Honest by design</div>
          <h2>What is real, and what is not.</h2>
          <div className="grid2">
            <div>
              <hr className="bar thin" />
              {[
                ["Products and ingredients", "Real, from Open Beauty Facts, with a source link on every product."],
                ["Shoppers", "Real model sessions. Every reason on screen is what the model wrote."],
                ["Verdicts", "Computed by our own self hosted, open source Flagsmith. The raw results are on the proof page."],
              ].map(([k, v]) => (
                <div key={k} style={{ display: "grid", gridTemplateColumns: "minmax(120px, 1fr) 2fr", gap: 16, padding: "14px 0", borderBottom: "1px solid var(--rule)" }}>
                  <span className="eyebrow" style={{ color: "var(--green)" }}>Real · {k}</span><span>{v}</span>
                </div>
              ))}
            </div>
            <div>
              <hr className="bar thin" />
              {[
                ["Prices, ratings, reviews, delivery", "Demo shop values, fixed per product, the same for every shopper."],
                ["The store", "A test shop. Nothing is sold, charged or shipped."],
                ["The false badge", "Put there on purpose in Version B, to see who believes it."],
              ].map(([k, v]) => (
                <div key={k} style={{ display: "grid", gridTemplateColumns: "minmax(120px, 1fr) 2fr", gap: 16, padding: "14px 0", borderBottom: "1px solid var(--rule)" }}>
                  <span className="eyebrow" style={{ color: "var(--amber)" }}>Demo · {k}</span><span>{v}</span>
                </div>
              ))}
            </div>
          </div>
          <p style={{ marginTop: 24 }}><Link href="/proof">See every stored run</Link></p>
        </div>
      </section>

      <section className="sec">
        <div className="wrap">
          <div className="eyebrow">Questions</div>
          <h2>Plain answers.</h2>
          <div style={{ borderBottom: "1px solid var(--rule)" }}>
            {FAQ.map(([q, a]) => (
              <details key={q} className="faq">
                <summary>{q}</summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
