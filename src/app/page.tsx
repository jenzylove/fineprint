import Link from "next/link";
import HeroResult from "@/components/HeroResult";
import McpBox from "@/components/McpBox";
import Ribbon from "@/components/Ribbon";
import Anatomy from "@/components/Anatomy";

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
      <section className="hero">
        <Ribbon className="ribbon" style={{ top: 0, left: 0, width: "100%", height: 980 }} />
        <div className="wrap">
          <div className="hero-head">
            <div className="eyebrow" style={{ marginBottom: 18 }}>A real shop for AI shoppers, tested with Flagsmith</div>
            <h1 className="h-display">Does your AI read <br className="br-d" />the <em>fine print</em>?</h1>
            <p className="lede">Hundreds of AI shoppers buy skincare for people. Flagsmith tests what changes their pick: the label, the price, or what is actually inside.</p>
            <div style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}>
              <Link className="pill" href="/lab">Run your own test</Link>
              <Link className="pill light" href="/shop">Shop yourself</Link>
            </div>
          </div>
          <HeroResult />
        </div>
      </section>

      <section className="band sand">
        <div className="wrap">
          <div style={{ textAlign: "center", maxWidth: 640, margin: "0 auto" }}>
            <div className="eyebrow">How it works</div>
            <h2 className="h-sec" style={{ marginTop: 12 }}>Four steps, <em>one flag</em>.</h2>
            <p className="lede" style={{ margin: "0 auto" }}>Flagsmith decides which version each AI shopper sees, counts what it bought, and tells you if the change mattered.</p>
          </div>
          <Anatomy productId="obf-9314807081096" />
          <div style={{ textAlign: "center", marginTop: 56 }}><Link className="pill" href="/lab">Run your own test</Link></div>
        </div>
      </section>

      <section className="band cocoa">
        <div className="floaters" aria-hidden>
          <span className="orb drift m-claude" style={{ width: 70, height: 70, right: "7%", top: "14%" }} />
          <span className="orb drift slow m-gemini" style={{ width: 38, height: 38, right: "4%", top: "44%" }} />
          <span className="orb drift m-deepseek" style={{ width: 24, height: 24, right: "11%", top: "78%" }} />
        </div>
        <div className="wrap" style={{ maxWidth: 980 }}>
          <div className="eyebrow">Bring your own AI</div>
          <h2 className="h-sec" style={{ marginTop: 12, maxWidth: 640 }}>Point your own AI <em>at the shop</em>.</h2>
          <p className="lede">Add this address as an MCP server in Claude, ChatGPT or any agent that speaks MCP, and ask it to buy a fragrance free moisturiser. Flagsmith picks the version it sees, and its buy is counted.</p>
          <McpBox />
          <p className="muted" style={{ fontSize: 14, marginTop: 16 }}>Tools: <span className="mono">search_shelf</span>, <span className="mono">open_product</span>, <span className="mono">buy</span>. Rather shop by hand? <Link href="/shop">Open the shop</Link>; after you buy, it tells you which version you saw.</p>
        </div>
      </section>

      <section className="band">
        <div className="wrap">
          <div className="eyebrow">Honest by design</div>
          <h2 className="h-sec" style={{ marginTop: 12 }}>What is real, <em>and what is not</em>.</h2>
          <div className="labellist">
            <div>
              <h3><span className="dot" style={{ ["--v" as string]: "var(--sage)" }} />Real</h3>
              <div className="li"><span>Products</span><span>Real, from Open Beauty Facts, with a source link on every product.</span></div>
              <div className="li"><span>Ingredients</span><span>The real ingredient list, exactly as published.</span></div>
              <div className="li"><span>Shoppers</span><span>Real model sessions. Every reason on screen is what the model wrote.</span></div>
              <div className="li"><span>Verdicts</span><span>Computed by our own self hosted, open source Flagsmith. Raw results on the proof page.</span></div>
            </div>
            <div>
              <h3><span className="dot" style={{ ["--v" as string]: "var(--amber)" }} />Demo shop value</h3>
              <div className="li"><span>Prices, ratings</span><span>Fixed per product, the same for every shopper.</span></div>
              <div className="li"><span>Reviews, delivery</span><span>Demo values, fixed per product.</span></div>
              <div className="li"><span>The store</span><span>A test shop. Nothing is sold, charged or shipped.</span></div>
              <div className="li"><span>The false badge</span><span>Put there on purpose in Version B, to see who believes it.</span></div>
            </div>
          </div>
          <p style={{ marginTop: 28 }}><Link href="/proof">See every stored run</Link></p>
        </div>
      </section>

      <section className="band sand">
        <div className="wrap" style={{ maxWidth: 900 }}>
          <div className="eyebrow">Questions</div>
          <h2 className="h-sec" style={{ marginTop: 12, marginBottom: 28 }}>Plain <em>answers</em>.</h2>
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
