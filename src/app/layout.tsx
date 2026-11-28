import type { Metadata } from "next";
import { Fraunces, Geist, JetBrains_Mono } from "next/font/google";
import Link from "next/link";
import ThemeButton from "@/components/ThemeButton";
import Logo from "@/components/Logo";
import Ribbon from "@/components/Ribbon";
import "./globals.css";

const serif = Fraunces({ subsets: ["latin"], style: ["normal", "italic"], axes: ["opsz", "SOFT"], variable: "--font-serif" });
const sans = Geist({ subsets: ["latin"], variable: "--font-sans" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono" });

export const metadata: Metadata = {
  title: "fineprint",
  description: "A real shop where AI shoppers buy for people, and Flagsmith tests what changes their pick: the label, the price, or what is actually inside.",
};

const themeScript = `try{var t=localStorage.getItem("fp-theme");if(t)document.documentElement.dataset.theme=t}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${serif.variable} ${sans.variable} ${mono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        {process.env.NEXT_PUBLIC_UI_FIXTURE === "1" && <div className="devbar">DEV FIXTURE: spike data, not the engine</div>}
        <div className="canvas">
          <header className="topbar">
            <div className="wrap">
              <Logo />
              <nav className="nav" aria-label="Main">
                <Link href="/lab">Lab</Link>
                <Link href="/shop">Shop</Link>
                <Link href="/proof">Proof</Link>
              </nav>
              <div className="navend">
                <Link href="/lab" className="pill light sm">Run a test</Link>
                <ThemeButton />
              </div>
            </div>
          </header>
          {children}
          <footer className="foot">
            <div className="ribbonline"><Ribbon variant="divider" /></div>
            <div className="wrap">
              <Logo />
              <div style={{ flex: "1 1 360px", maxWidth: 620 }}>
                Products, ingredients and photos from{" "}
                <a href="https://world.openbeautyfacts.org" target="_blank" rel="noreferrer">Open Beauty Facts</a> (data{" "}
                <a href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noreferrer">ODbL</a>, photos CC BY SA). Built on open source Flagsmith. Not medical advice.
              </div>
              <div style={{ display: "flex", gap: 18 }}>
                <a href="https://github.com/jenzylove/fineprint" target="_blank" rel="noreferrer">GitHub</a>
                <Link href="/proof">Every run</Link>
              </div>
            </div>
          </footer>
        </div>
      </body>
    </html>
  );
}
