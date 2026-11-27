"use client";
import { useEffect, useState } from "react";

export default function McpBox() {
  const [origin, setOrigin] = useState("");
  const [copied, setCopied] = useState(false);
  useEffect(() => setOrigin(window.location.origin), []);
  const url = `${origin}/api/mcp`;
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "stretch" }}>
      <code className="mono" style={{ fontSize: 14, border: "1px solid var(--ink)", padding: "12px 14px", flex: "1 1 260px", wordBreak: "break-all" }}>{url}</code>
      <button className="btn" onClick={() => { navigator.clipboard?.writeText(url).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1600); }); }}>
        {copied ? "Copied" : "Copy"}
      </button>
    </div>
  );
}
