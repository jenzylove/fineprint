"use client";
import { useEffect, useState } from "react";

/** The shop's MCP address, with the three tools an outside AI gets. */
export default function McpBox() {
  const [origin, setOrigin] = useState("");
  const [copied, setCopied] = useState(false);
  useEffect(() => setOrigin(window.location.origin), []);
  const url = `${origin}/api/mcp`;
  return (
    <div className="term">
      <div className="addr">
        <code>{url}</code>
        <button className="btn sm hotbtn" onClick={() => { navigator.clipboard?.writeText(url).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1600); }); }}>
          {copied ? "Copied" : "Copy address"}
        </button>
      </div>
      <div className="ln"><b>search_shelf</b><span>Your AI sees the shelf. Flagsmith picks Version A or B for it.</span></div>
      <div className="ln"><b>open_product</b><span>It may open a product page and read the real ingredients. Or not.</span></div>
      <div className="ln"><b>buy</b><span>It buys one product and says why. The buy is counted.<span className="caret" aria-hidden /></span></div>
    </div>
  );
}
