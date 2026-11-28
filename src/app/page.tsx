import Link from "next/link";
import HeroResult from "@/components/HeroResult";
import McpBox from "@/components/McpBox";
import Ribbon, { RibbonDivider } from "@/components/Ribbon";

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

const ORBS = ["m-claude", "m-gemini", "m-deepseek", "m-openai"];

export default function Home() {
  return (
    <main>
      <section className="hero">
        <Ribbon className="ribbon" style={{ inset: 0, width: "100%", height: "100%" }} />
        <div className="wrap">
          <div className="hero-head">
            <div className="eyebrow" style={{ marginBottom: 14 }}>A real shop for AI shoppers, tested with Flagsmith</div>
            <h1 className="h-display">Does your AI read the fine print?</h1>
            <p className="lede">Hundreds of AI shoppers buy skincare for people. Flagsmith tests what changes their pick: the label, the price, or what is actually inside.</p>
            <div style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}>
              <Link className="pill" href="/lab">Run your own test</Link>
              <Link className="pill light" href="/shop">Shop yourself</Link>
            </div>
          </div>
          <div className="phone-only" style={{ margin: "28px -16px 0" }}><RibbonDivider /></div>
          <HeroResult />
        </div>
      </section>

      <RibbonDivider />

      <section className="sec">
        <div className="wrap">
          <div className="eyebrow">How it works</div>
          <h2 className="h-sec">Four steps, one flag.</h2>
          <p className="lede" style={{ marginBottom: 32 }}>Flagsmith decides which version each AI shopper sees, counts what it bought, and tells you if the change mattered.</p>
          <div className="steps">
            {STEPS.map((s, i) => (
              <div key={s.n} className={`glass${i === 2 ? " raised" : ""}`}>
                <span className={`orb num ${ORBS[i]}`}>{s.n}</span>
                <h3 style={{ fontSize: 22 }}>{s.t}</h3>
                <p className="muted" style={{ fontSize: 15, margin: 0 }}>{s.d}</p>
              </div>
            ))}
          </div>
          <div className="glass flat" style={{ marginTop: 24, padding: "18px 22px", display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10, fontSize: 14, fontWeight: 600 }} aria-label="Shelf and errand go to Flagsmith, which sends each shopper to version A or B; buys are scored, then the winner ships">
            <span>Shelf and errand</span><span className="muted">→</span>
            <span className="pill sm" style={{ boxShadow: "none" }}>Flagsmith</span><span className="muted">→</span>
            <span>Version A, plain</span><span className="muted">or</span><span className="coral">Version B, one change</span><span className="muted">→</span>
            <span>AI shopper buys</span><span className="muted">→</span>
            <span>Scored on real ingredients</span><span className="muted">→</span>
            <span style={{ color: "var(--sage)" }}>Ship the winner</span>
          </div>
          <div style={{ marginTop: 32 }}><Link className="pill" href="/lab">Run your own test</Link></div>
        </div>
      </section>

      <RibbonDivider flip />

      <section className="sec">
        <div className="wrap grid2" style={{ alignItems: "center" }}>
          <div>
            <div className="eyebrow">Bring your own AI</div>
            <h2 className="h-sec">Point your own AI at the shop.</h2>
            <p className="lede">Add this address as an MCP server in Claude, ChatGPT or any agent that speaks MCP. Ask it to buy a fragrance free moisturiser. Flagsmith picks the version it sees, and its buy is counted.</p>
          </div>
          <div className="glass raised pad">
            <div style={{ display: "flex", gap: 10, marginBottom: 18 }}>
              {ORBS.map((o, i) => <span key={o} className={`orb drift${i % 2 ? " slow" : ""} ${o}`} style={{ width: 30, height: 30 }} aria-hidden />)}
            </div>
            <div className="eyebrow" style={{ marginBottom: 8 }}>MCP address</div>
            <McpBox />
            <p className="muted" style={{ fontSize: 14, marginTop: 14 }}>Tools: <span className="mono">search_shelf</span>, <span className="mono">open_product</span>, <span className="mono">buy</span>.</p>
            <p style={{ margin: 0, fontSize: 15 }}>Rather shop by hand? <Link href="/shop">Open the shop</Link>. After you buy, it tells you which version you saw.</p>
          </div>
        </div>
      </section>

      <RibbonDivider />

      <section className="sec">
        <div className="wrap">
          <div className="eyebrow">Honest by design</div>
          <h2 className="h-sec">What is real, and what is not.</h2>
          <div className="grid2" style={{ marginTop: 24 }}>
            {([
              ["Real", "var(--sage)", [
                ["Products and ingredients", "Real, from Open Beauty Facts, with a source link on every product."],
                ["Shoppers", "Real model sessions. Every reason on screen is what the model wrote."],
                ["Verdicts", "Computed by our own self hosted, open source Flagsmith. The raw results are on the proof page."],
              ]],
              ["Demo", "var(--amber)", [
                ["Prices, ratings, reviews, delivery", "Demo shop values, fixed per product, the same for every shopper."],
                ["The store", "A test shop. Nothing is sold, charged or shipped."],
                ["The false badge", "Put there on purpose in Version B, to see who believes it."],
              ]],
            ] as [string, string, string[][]][]).map(([title, color, items]) => (
              <div key={title} className="glass pad">
                <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
                  <span className="dot" style={{ ["--v" as string]: color, width: 10, height: 10 }} />
                  <h3 style={{ fontSize: 24 }}>{title}</h3>
                </div>
                {items.map(([k, v]) => (
                  <div key={k} className="row" style={{ display: "block" }}>
                    <div style={{ fontWeight: 650, color: "var(--ink)" }}>{k}</div>
                    <div>{v}</div>
                  </div>
                ))}
              </div>
            ))}
          </div>
          <p style={{ marginTop: 24 }}><Link href="/proof">See every stored run</Link></p>
        </div>
      </section>

      <RibbonDivider flip />

      <section className="sec">
        <div className="wrap" style={{ maxWidth: 920 }}>
          <div className="eyebrow">Questions</div>
          <h2 className="h-sec" style={{ marginBottom: 24 }}>Plain answers.</h2>
          {FAQ.map(([q, a]) => (
            <details key={q} className="faq">
              <summary>{q}</summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </section>
    </main>
  );
}
