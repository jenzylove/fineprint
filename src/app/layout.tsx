import type { Metadata } from "next";
import { Archivo, Martian_Mono, Instrument_Serif, Inter } from "next/font/google";
import Link from "next/link";
import Logo, { Mark } from "@/components/Logo";
import "./globals.css";
import "./v5.css";

const sans = Archivo({ subsets: ["latin"], axes: ["wdth"], variable: "--font-sans" });
const mono = Martian_Mono({ subsets: ["latin"], variable: "--font-mono" });
const serif = Instrument_Serif({ subsets: ["latin"], weight: "400", style: ["normal", "italic"], variable: "--font-serif" });
const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export const metadata: Metadata = {
  title: "Fineprint",
  description: "Do AI shoppers read the label or the ingredients? A Flagsmith A/B test with hundreds of real AI shoppers in a demo skincare shop.",
};


export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable} ${serif.variable} ${inter.variable}`} suppressHydrationWarning>
      <head>
      </head>
      <body>
        {process.env.NEXT_PUBLIC_UI_FIXTURE === "1" && <div className="devbar">DEV FIXTURE: spike data, not the engine</div>}
        <header className="topbar">
          <div className="wrap">
            <Logo />
            <nav className="nav" aria-label="Main">
              <Link href="/#finding">Results</Link>
              <Link href="/#how">How it works</Link>
              <Link href="/proof">Proof</Link>
            </nav>
            <div className="navend">
              <Link href="/live" className="btn sm hotbtn">Watch it live</Link>
            </div>
          </div>
        </header>
        {children}
        <footer className="foot">
          <div className="wrap">
            <div className="giant loud" aria-hidden>fineprint<Mark /></div>
            <div className="foot-grid">
              <p className="fine" style={{ maxWidth: 640 }}>
                <b>The fine print.</b> Fineprint is an A/B test in a demo shop: nothing is sold, charged or shipped. The shop uses real products, ingredient lists and photos from{" "}
                <a href="https://world.openbeautyfacts.org" target="_blank" rel="noreferrer">Open Beauty Facts</a> (data{" "}
                <a href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noreferrer">ODbL</a>, photos CC BY SA). Prices, ratings, reviews and delivery times are demo values. Every result on this site is read from a stored run and computed by self hosted, open source Flagsmith. Not medical advice.
              </p>
              <nav aria-label="Pages">
                <Link href="/live">Watch it live</Link>
                <Link href="/shop">Shop it yourself</Link>
                <Link href="/lab">Set up your own test</Link>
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
