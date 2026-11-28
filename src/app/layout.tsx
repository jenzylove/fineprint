import type { Metadata } from "next";
import { Inter_Tight, JetBrains_Mono } from "next/font/google";
import Link from "next/link";
import ThemeButton from "@/components/ThemeButton";
import "./globals.css";

const sans = Inter_Tight({ subsets: ["latin"], weight: ["400", "500", "600", "700", "800"], variable: "--font-sans" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono" });

export const metadata: Metadata = {
  title: "Fineprint",
  description: "A real shop where AI shoppers buy for people, and Flagsmith tests what changes their pick: the label, the price, or what is actually inside.",
};

const themeScript = `try{var t=localStorage.getItem("fp-theme");if(t)document.documentElement.dataset.theme=t}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        {process.env.NEXT_PUBLIC_UI_FIXTURE === "1" && <div className="devbar">DEV FIXTURE: spike data, not the engine</div>}
        <div className="canvas">
          <header className="topbar">
            <div className="wrap">
              <Link href="/" className="brand"><span className="orb m-claude" aria-hidden />Fineprint</Link>
              <nav className="nav" aria-label="Main">
                <Link href="/lab">Lab</Link>
                <Link href="/shop">Shop</Link>
                <Link href="/proof">Proof</Link>
              </nav>
              <div className="navend">
                <Link href="/lab" className="pill light sm">Run a test <span className="arr">→</span></Link>
                <ThemeButton />
              </div>
            </div>
          </header>
          {children}
          <footer className="foot">
            <div className="wrap">
              <div>
                <div className="brand" style={{ fontSize: 18, marginBottom: 6 }}><span className="orb m-claude" aria-hidden />Fineprint</div>
                <div>Built on open source Flagsmith.</div>
              </div>
              <div style={{ maxWidth: 460 }}>
                Products, ingredients and photos from{" "}
                <a href="https://world.openbeautyfacts.org" target="_blank" rel="noreferrer">Open Beauty Facts</a>, data under the{" "}
                <a href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noreferrer">ODbL</a>, photos CC BY SA by their uploaders.
                Nothing here is medical advice.
              </div>
              <div>
                <a href="https://github.com/jenzylove/fineprint" target="_blank" rel="noreferrer">GitHub</a>
                {" · "}<Link href="/proof">Every run</Link>
              </div>
            </div>
          </footer>
        </div>
      </body>
    </html>
  );
}
