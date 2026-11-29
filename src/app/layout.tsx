import type { Metadata } from "next";
import { Archivo, Martian_Mono } from "next/font/google";
import Link from "next/link";
import ThemeButton from "@/components/ThemeButton";
import Logo, { Mark } from "@/components/Logo";
import "./globals.css";

const sans = Archivo({ subsets: ["latin"], axes: ["wdth"], variable: "--font-sans" });
const mono = Martian_Mono({ subsets: ["latin"], variable: "--font-mono" });

export const metadata: Metadata = {
  title: "Fineprint",
  description: "The test lab for selling to AI shoppers. Hundreds of real AI shoppers visit a shop page, Flagsmith shows each one Version A or Version B, and you see what changes their choice.",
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
        <header className="topbar">
          <div className="wrap">
            <Logo />
            <nav className="nav" aria-label="Main">
              <Link href="/lab">Lab</Link>
              <Link href="/shop">Shop</Link>
              <Link href="/proof">Proof</Link>
            </nav>
            <div className="navend">
              <Link href="/lab" className="btn sm">Run a test</Link>
              <ThemeButton />
            </div>
          </div>
        </header>
        {children}
        <footer className="foot">
          <div className="wrap">
            <div className="giant loud" aria-hidden>fineprint<Mark /></div>
            <div className="foot-grid">
              <p className="fine" style={{ maxWidth: 640 }}>
                <b>The fine print.</b> Fineprint is a test lab, not a store: nothing is sold, charged or shipped. Test shelf 01 uses real products, ingredient lists and photos from{" "}
                <a href="https://world.openbeautyfacts.org" target="_blank" rel="noreferrer">Open Beauty Facts</a> (data{" "}
                <a href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noreferrer">ODbL</a>, photos CC BY SA). Prices, ratings, reviews and delivery times are demo values. Every result on this site is read from a stored run and computed by self hosted, open source Flagsmith. Not medical advice.
              </p>
              <nav aria-label="Pages">
                <Link href="/lab">Run a test</Link>
                <Link href="/shop">Shop the shelf yourself</Link>
                <Link href="/proof">Every stored run</Link>
              </nav>
              <nav aria-label="Elsewhere">
                <a href="https://github.com/jenzylove/fineprint" target="_blank" rel="noreferrer">GitHub</a>
                <a href="https://www.flagsmith.com" target="_blank" rel="noreferrer">Flagsmith</a>
              </nav>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
