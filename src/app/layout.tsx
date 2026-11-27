import type { Metadata } from "next";
import { Instrument_Serif, JetBrains_Mono, Newsreader } from "next/font/google";
import Link from "next/link";
import ThemeButton from "@/components/ThemeButton";
import "./globals.css";

const display = Instrument_Serif({ subsets: ["latin"], weight: "400", style: ["normal", "italic"], variable: "--font-display" });
const text = Newsreader({ subsets: ["latin"], variable: "--font-text" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono" });

export const metadata: Metadata = {
  title: "Fineprint",
  description: "A real shop where AI shoppers buy for people, and Flagsmith tests what changes their pick: the label, the price, or what is actually inside.",
};

const themeScript = `try{var t=localStorage.getItem("fp-theme");if(t)document.documentElement.dataset.theme=t}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${text.variable} ${mono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        {process.env.NEXT_PUBLIC_UI_FIXTURE === "1" && <div className="devbar">DEV FIXTURE: spike data, not the engine</div>}
        <header className="mast">
          <div className="wrap">
            <Link href="/" className="brand">Fine<i>print</i></Link>
            <nav className="nav" aria-label="Main">
              <Link href="/lab">Lab</Link>
              <Link href="/shop">Shop</Link>
              <Link href="/proof">Proof</Link>
              <ThemeButton />
            </nav>
          </div>
        </header>
        {children}
        <footer className="foot">
          <div className="wrap">
            <div>
              <div className="brand" style={{ fontSize: 22, color: "var(--ink)" }}>Fine<i>print</i></div>
              <div>Built on open source Flagsmith.</div>
            </div>
            <div>
              Products and ingredients from{" "}
              <a href="https://world.openbeautyfacts.org" target="_blank" rel="noreferrer">Open Beauty Facts</a>, under the{" "}
              <a href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noreferrer">ODbL</a>.<br />
              Product images CC BY SA by their uploaders. Nothing here is medical advice.
            </div>
            <div>
              <a href="https://github.com/jenzylove/fineprint" target="_blank" rel="noreferrer">GitHub</a>
              {" · "}<Link href="/proof">Every run</Link>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
