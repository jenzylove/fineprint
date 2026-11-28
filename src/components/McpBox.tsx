"use client";
import { useEffect, useState } from "react";

export default function McpBox() {
  const [origin, setOrigin] = useState("");
  const [copied, setCopied] = useState(false);
  useEffect(() => setOrigin(window.location.origin), []);
  const url = `${origin}/api/mcp`;
  return (
    <div className="mcp-line">
      <code>{url}</code>
      <button className="pill light sm" onClick={() => { navigator.clipboard?.writeText(url).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1600); }); }}>
        {copied ? "Copied" : "Copy address"}
      </button>
    </div>
  );
}
