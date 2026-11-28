"use client";
import { useEffect, useState } from "react";

export default function McpBox() {
  const [origin, setOrigin] = useState("");
  const [copied, setCopied] = useState(false);
  useEffect(() => setOrigin(window.location.origin), []);
  const url = `${origin}/api/mcp`;
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "stretch" }}>
      <code className="mono" style={{ fontSize: 14, background: "var(--plate)", color: "#3e322a", borderRadius: 14, padding: "13px 16px", flex: "1 1 260px", wordBreak: "break-all" }}>{url}</code>
      <button className="pill sm" onClick={() => { navigator.clipboard?.writeText(url).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1600); }); }}>
        {copied ? "Copied" : "Copy"}
      </button>
    </div>
  );
}
